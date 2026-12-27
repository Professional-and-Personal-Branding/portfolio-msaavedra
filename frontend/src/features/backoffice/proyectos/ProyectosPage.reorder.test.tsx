/**
 * Visibilidad y orden desde la fila en Proyectos, repositorios y enlaces (change
 * `add-inline-visibility-and-reorder`): Switch con `PATCH { visible }` y un solo `PUT …/order`.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import {
  ADMIN_PROJECTS,
  ADMIN_REPOSITORIES,
  ADMIN_SOCIAL_LINKS,
  makeAdminProject,
} from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const THREE_PROJECTS = [
  ...ADMIN_PROJECTS,
  makeAdminProject({ id: 'proj-3', name: 'Herramienta Interna de Métricas', order: 2 }),
];

/** Lista con estado: el `PUT` reordena lo que devuelve el siguiente `GET`. */
function stateful<T extends { id: string }>(path: string, initial: T[]) {
  let current = [...initial];
  const puts: string[][] = [];
  const patches: unknown[] = [];
  const handlers = [
    http.get(`${API}/admin/${path}`, () => HttpResponse.json(current)),
    http.put(`${API}/admin/${path}/order`, async ({ request }) => {
      const { ids } = (await request.json()) as { ids: string[] };
      puts.push(ids);
      current = ids.map((id) => current.find((item) => item.id === id)!);
      return new HttpResponse(null, { status: 204 });
    }),
    http.patch(`${API}/admin/${path}/:id`, async ({ request, params }) => {
      const body = (await request.json()) as object;
      patches.push(body);
      const updated = { ...current.find((entry) => entry.id === params.id)!, ...body };
      current = current.map((entry) => (entry.id === params.id ? updated : entry));
      return HttpResponse.json(updated);
    }),
  ];
  return { handlers, puts, patches };
}

const openPage = async () => {
  renderWithProviders(<AppRouter />, { route: '/admin/proyectos' });
  await screen.findByRole('heading', { level: 1, name: /Proyectos, repositorios y enlaces/ });
  const projects = await screen.findByRole('region', { name: 'Proyectos destacados' });
  const repositories = screen.getByRole('region', { name: 'Repositorios destacados' });
  const links = screen.getByRole('region', { name: 'Enlaces sociales' });
  await within(projects).findAllByRole('listitem');
  await within(repositories).findAllByRole('listitem');
  await within(links).findAllByRole('listitem');
  return { projects, repositories, links };
};

const names = (region: HTMLElement) =>
  within(region)
    .getAllByRole('listitem')
    .map((item) => item.querySelector('p')?.textContent ?? '');

describe('Proyectos — visibilidad y orden desde la fila', () => {
  it('Ocultar un proyecto: PATCH con solo { visible: false } y «Oculto» sin recargar', async () => {
    const list = stateful('projects', THREE_PROJECTS);
    server.use(...list.handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { projects } = await openPage();

    const toggle = within(projects).getByRole('switch', {
      name: 'Visible en el portafolio: Herramienta Interna de Métricas',
    });
    await user.click(toggle);

    await waitFor(() => expect(list.patches).toEqual([{ visible: false }]));
    const row = toggle.closest('li')!;
    expect(within(row).getByText('Oculto')).toBeInTheDocument();
    expect(row).toHaveAttribute('data-visible', 'false');
  });

  it('Guardar: PUT /api/admin/projects/order con los tres ids y el orden ya visible', async () => {
    const list = stateful('projects', THREE_PROJECTS);
    server.use(...list.handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { projects } = await openPage();

    await user.click(
      within(projects).getByRole('button', { name: `Mover ${THREE_PROJECTS[0]!.name}` }),
    );
    await user.keyboard('{ArrowDown}');
    expect(names(projects)[1]).toContain(THREE_PROJECTS[0]!.name);
    await user.keyboard('{Enter}');

    await waitFor(() => expect(list.puts).toEqual([['proj-2', 'proj-1', 'proj-3']]));
    expect(
      screen.getAllByRole('status').some((node) => node.textContent === 'Orden guardado'),
    ).toBe(true);
  });

  it('Repositorios: PUT /api/admin/featured-repositories/order con sus ids', async () => {
    const list = stateful('featured-repositories', ADMIN_REPOSITORIES);
    server.use(...list.handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { repositories } = await openPage();

    await user.click(within(repositories).getByRole('button', { name: 'Mover reservas-api' }));
    await user.click(within(repositories).getByRole('button', { name: 'Bajar una posición' }));
    await user.click(within(repositories).getByRole('button', { name: 'Listo' }));

    await waitFor(() => expect(list.puts).toEqual([['repo-2', 'repo-1']]));
  });

  it('Enlaces sociales: el Switch usa la plataforma y el PUT va a /social-links/order', async () => {
    const list = stateful('social-links', ADMIN_SOCIAL_LINKS);
    server.use(...list.handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { links } = await openPage();

    const toggle = within(links).getByRole('switch', {
      name: 'Visible en el portafolio: github',
    });
    expect(toggle).toBeChecked();
    await user.click(within(links).getByRole('button', { name: 'Mover github' }));
    await user.keyboard('{ArrowDown}{Enter}');

    await waitFor(() => expect(list.puts).toEqual([['sl-2', 'sl-1']]));
  });

  it('las tres listas comparten un solo modo mover', async () => {
    const list = stateful('projects', THREE_PROJECTS);
    server.use(...list.handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { projects, repositories } = await openPage();

    const project = within(projects).getByRole('button', {
      name: `Mover ${THREE_PROJECTS[0]!.name}`,
    });
    await user.click(project);
    await user.click(within(repositories).getByRole('button', { name: 'Mover reservas-api' }));

    expect(project).toHaveAttribute('aria-pressed', 'false');
  });
});
