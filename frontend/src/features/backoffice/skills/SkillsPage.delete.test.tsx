import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/shared/components/ui/toast';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeAdminCuratedProfile, OVERRIDES_CATEGORIES } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { chooseFromRowMenu, confirmDelete, readyDeleteDialog } from '@/test/row-menu';
import type { AdminSkillCategory } from '../shared/admin-types';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  toast.dismiss();
});
afterAll(() => server.close());

/** Como la base de ejemplo: «Kotlin» (de Lenguajes) está excluida a mano por un perfil. */
const OVERRIDES = makeAdminCuratedProfile({
  id: 'cp-ov',
  title: { es: 'Backend con ajustes manuales', en: 'Backend with manual tweaks' },
  excludeIds: ['sk-kotlin'],
});

const EMPTY_CATEGORY: AdminSkillCategory = {
  id: 'cat-empty',
  name: { es: 'Vacía', en: 'Empty' },
  order: 2,
  skills: [],
};

const open = async (categories: AdminSkillCategory[] = OVERRIDES_CATEGORIES) => {
  server.use(
    http.get(`${API}/admin/skill-categories`, () => HttpResponse.json(categories)),
    http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([OVERRIDES])),
    ...adminHandlers,
  );
  renderWithProviders(<AppRouter />, { route: '/admin/skills' });
  await screen.findByRole('region', { name: 'Lenguajes' });
};

describe('SkillsPage — borrar con impacto', () => {
  it('Skill excluida: dice que el perfil la excluye y que no cambia lo que muestra', async () => {
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'Kotlin', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar skill');
    await waitFor(() =>
      expect(dialog).toHaveTextContent(
        '1 perfil curado excluye esta skill: Backend con ajustes manuales. No cambia lo que muestra.',
      ),
    );
  });

  it('Skill: no ofrece Ocultar en su lugar', async () => {
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'Java', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar skill');
    expect(within(dialog).queryByRole('button', { name: /Ocultar/ })).toBeNull();
    expect(dialog).toHaveTextContent('Ningún perfil curado elige esta skill a mano.');
  });

  it('Categoría con skills referenciadas: el botón cuenta la cascada y el impacto usa todas', async () => {
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'Lenguajes', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar categoría');
    expect(
      within(dialog).getByRole('button', { name: 'Borrar categoría y sus 2 skills' }),
    ).toBeVisible();
    await waitFor(() =>
      expect(dialog).toHaveTextContent(
        '1 perfil curado excluye alguna de sus skills: Backend con ajustes manuales. No cambia lo que muestra.',
      ),
    );
    expect(within(dialog).queryByRole('button', { name: /Ocultar/ })).toBeNull();
  });

  it('Categoría con una skill: «y su skill»', async () => {
    const user = userEvent.setup();
    await open([
      OVERRIDES_CATEGORIES[0]!,
      { ...OVERRIDES_CATEGORIES[1]!, skills: OVERRIDES_CATEGORIES[1]!.skills.slice(0, 1) },
    ]);

    await chooseFromRowMenu(user, 'Frontend', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar categoría');
    expect(
      within(dialog).getByRole('button', { name: 'Borrar categoría y su skill' }),
    ).toBeVisible();
  });

  it('Categoría vacía: «Borrar categoría» y sin referencias', async () => {
    const user = userEvent.setup();
    await open([...OVERRIDES_CATEGORIES, EMPTY_CATEGORY]);

    await chooseFromRowMenu(user, 'Vacía', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar categoría');
    expect(within(dialog).getByRole('button', { name: 'Borrar categoría' })).toBeVisible();
    await waitFor(() =>
      expect(dialog).toHaveTextContent('Ningún perfil curado elige alguna de sus skills a mano.'),
    );
  });

  it('Borrar una categoría del medio: el foco pasa al «Más» de la siguiente', async () => {
    let categories = [...OVERRIDES_CATEGORIES, EMPTY_CATEGORY];
    server.use(
      http.get(`${API}/admin/skill-categories`, () => HttpResponse.json(categories)),
      http.delete(`${API}/admin/skill-categories/:id`, ({ params }) => {
        categories = categories.filter((category) => category.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      }),
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([])),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/skills' });
    await screen.findByRole('region', { name: 'Lenguajes' });

    await chooseFromRowMenu(user, 'Frontend', 'Borrar');
    await confirmDelete(user);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Más acciones de Vacía' })).toHaveFocus(),
    );
    expect(await screen.findByText('Frontend se borró.')).toBeInTheDocument();
  });

  it('Borrar una skill: pasa al «Más» de la vecina del chip', async () => {
    let categories = structuredClone(OVERRIDES_CATEGORIES);
    server.use(
      http.get(`${API}/admin/skill-categories`, () => HttpResponse.json(categories)),
      http.delete(`${API}/admin/skills/:id`, ({ params }) => {
        categories = categories.map((category) => ({
          ...category,
          skills: category.skills.filter((skill) => skill.id !== params.id),
        }));
        return new HttpResponse(null, { status: 204 });
      }),
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([])),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/skills' });
    await screen.findByRole('region', { name: 'Lenguajes' });

    await chooseFromRowMenu(user, 'Kotlin', 'Borrar');
    await confirmDelete(user);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Más acciones de Java' })).toHaveFocus(),
    );
  });
});
