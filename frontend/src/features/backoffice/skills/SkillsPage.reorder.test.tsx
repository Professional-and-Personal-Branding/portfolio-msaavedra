/**
 * Orden desde la fila en Skills (change `add-inline-visibility-and-reorder`): **Mover** en el
 * encabezado de cada categoría y en cada chip, sin Switch, y sin **Mover** con una búsqueda.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { ADMIN_CATEGORIES } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import type { AdminSkillCategory } from '../shared/admin-types';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** Categorías con estado: los `PUT` reordenan lo que devuelve el siguiente `GET`. */
function statefulCategories() {
  let current: AdminSkillCategory[] = structuredClone(ADMIN_CATEGORIES);
  const categoryPuts: string[][] = [];
  const skillPuts: Array<{ categoryId: string; ids: string[] }> = [];
  const handlers = [
    http.get(`${API}/admin/skill-categories`, () => HttpResponse.json(current)),
    http.put(`${API}/admin/skill-categories/order`, async ({ request }) => {
      const { ids } = (await request.json()) as { ids: string[] };
      categoryPuts.push(ids);
      current = ids.map((id) => current.find((category) => category.id === id)!);
      return new HttpResponse(null, { status: 204 });
    }),
    http.put(
      `${API}/admin/skill-categories/:categoryId/skills/order`,
      async ({ request, params }) => {
        const { ids } = (await request.json()) as { ids: string[] };
        const categoryId = String(params.categoryId);
        skillPuts.push({ categoryId, ids });
        current = current.map((category) =>
          category.id === categoryId
            ? {
                ...category,
                skills: ids.map((id) => category.skills.find((skill) => skill.id === id)!),
              }
            : category,
        );
        return new HttpResponse(null, { status: 204 });
      },
    ),
  ];
  return { handlers, categoryPuts, skillPuts };
}

const openPage = async (route = '/admin/skills') => {
  renderWithProviders(<AppRouter />, { route });
  await screen.findByRole('region', { name: 'Lenguajes' });
};

const skillNames = (region: HTMLElement) =>
  within(region)
    .getAllByRole('listitem')
    .map((item) => item.querySelector('span')?.textContent ?? '');
const statusText = () =>
  screen
    .getAllByRole('status')
    .map((node) => node.textContent)
    .join(' | ');

describe('SkillsPage — orden desde la fila', () => {
  it('Skills: Flecha derecha pasa la skill después de la siguiente, dentro de su categoría', async () => {
    const state = statefulCategories();
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage();
    const languages = screen.getByRole('region', { name: 'Lenguajes' });

    await user.click(within(languages).getByRole('button', { name: 'Mover TypeScript' }));
    await user.keyboard('{ArrowRight}');
    expect(statusText()).toContain('TypeScript: posición 2 de 2');
    expect(skillNames(languages)).toEqual(['Java', 'TypeScript']);
    // Es la última de su categoría: la flecha no la saca de ahí.
    await user.keyboard('{ArrowRight}');
    expect(statusText()).toContain('TypeScript: posición 2 de 2');

    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(state.skillPuts).toEqual([{ categoryId: 'cat-1', ids: ['sk-2', 'sk-1'] }]),
    );
    expect(state.categoryPuts).toHaveLength(0);
  });

  it('Flecha izquierda sube la skill y Escape devuelve el orden sin peticiones', async () => {
    const state = statefulCategories();
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage();
    const languages = screen.getByRole('region', { name: 'Lenguajes' });

    await user.click(within(languages).getByRole('button', { name: 'Mover Java' }));
    await user.keyboard('{ArrowLeft}');
    expect(skillNames(languages)).toEqual(['Java', 'TypeScript']);
    await user.keyboard('{Escape}');

    expect(skillNames(languages)).toEqual(['TypeScript', 'Java']);
    expect(state.skillPuts).toHaveLength(0);
  });

  it('una categoría con una sola skill no muestra Mover en su chip', async () => {
    const state = statefulCategories();
    server.use(...state.handlers, ...adminHandlers);
    await openPage();

    const methodologies = screen.getByRole('region', { name: 'Metodologías' });
    expect(
      within(methodologies).queryByRole('button', { name: 'Mover Scrum' }),
    ).not.toBeInTheDocument();
  });

  it('Categorías: Mover en el encabezado envía un PUT con todas las categorías', async () => {
    const state = statefulCategories();
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Mover Lenguajes' }));
    await user.click(screen.getByRole('button', { name: 'Bajar una posición' }));
    await user.click(screen.getByRole('button', { name: 'Listo' }));

    await waitFor(() => expect(state.categoryPuts).toEqual([['cat-2', 'cat-1']]));
    expect(
      screen
        .getAllByRole('region')
        .map((region) => region.getAttribute('aria-label'))
        .slice(0, 2),
    ).toEqual(['Metodologías', 'Lenguajes']);
  });

  it('no hay Switch de visibilidad en Skills', async () => {
    const state = statefulCategories();
    server.use(...state.handlers, ...adminHandlers);
    await openPage();

    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('Búsqueda en Skills: sin Mover y con el aviso; Limpiar la búsqueda los devuelve', async () => {
    const state = statefulCategories();
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage('/admin/skills?q=java');

    expect(screen.queryByRole('button', { name: /^Mover / })).not.toBeInTheDocument();
    expect(screen.getByText('Limpiá la búsqueda y los filtros para reordenar')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }));

    expect(
      screen.queryByText('Limpiá la búsqueda y los filtros para reordenar'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mover Lenguajes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mover TypeScript' })).toBeInTheDocument();
  });
});
