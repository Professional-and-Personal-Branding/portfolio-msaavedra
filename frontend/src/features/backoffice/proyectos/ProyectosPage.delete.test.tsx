import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/shared/components/ui/toast';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import {
  ADMIN_PROJECTS,
  makeAdminCuratedProfile,
  makeAdminEvidence,
  makeAdminProject,
  makeAdminRepository,
} from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { chooseFromRowMenu, confirmDelete, readyDeleteDialog } from '@/test/row-menu';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  toast.dismiss();
});
afterAll(() => server.close());

const OVERRIDES = makeAdminCuratedProfile({
  id: 'cp-ov',
  slug: 'ejemplo-overrides',
  title: { es: 'Backend con ajustes manuales', en: 'Backend with manual tweaks' },
  includeIds: ['proj-1'],
});

/** Perfiles de la base de ejemplo: uno incluye el proyecto a mano. */
const withProfiles = (profiles = [OVERRIDES]) =>
  http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json(profiles));

const openPage = async () => {
  renderWithProviders(<AppRouter />, { route: '/admin/proyectos' });
  const projects = await screen.findByRole('region', { name: 'Proyectos destacados' });
  await within(projects).findByText('Portafolio Administrable');
  return projects;
};

describe('ProyectosPage — borrar con impacto', () => {
  it('Proyecto incluido a mano: nombra el perfil y avisa de las referencias huérfanas', async () => {
    server.use(withProfiles(), ...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Portafolio Administrable', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar proyecto');

    await waitFor(() =>
      expect(dialog).toHaveTextContent(
        '1 perfil curado incluye este proyecto a mano: Backend con ajustes manuales. Dejará de verse ahí.',
      ),
    );
    expect(dialog).toHaveTextContent(
      'Esas referencias quedan huérfanas: Revisión las marca y el constructor ofrece quitarlas.',
    );
    expect(dialog).toHaveTextContent('También deja de verse donde entraba por sus tags.');
  });

  it('Ocultar un proyecto incluido: PATCH con solo visible, ningún DELETE y el aviso', async () => {
    const patches: { id: string; body: unknown }[] = [];
    let deletes = 0;
    let list = [...ADMIN_PROJECTS];
    server.use(
      http.get(`${API}/admin/projects`, () => HttpResponse.json(list)),
      http.patch(`${API}/admin/projects/:id`, async ({ request, params }) => {
        patches.push({ id: String(params.id), body: await request.json() });
        list = list.map((project) =>
          project.id === params.id ? { ...project, visible: false } : project,
        );
        return HttpResponse.json(makeAdminProject({ visible: false }));
      }),
      http.delete(`${API}/admin/projects/:id`, () => {
        deletes += 1;
        return new HttpResponse(null, { status: 204 });
      }),
      withProfiles(),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const projects = await openPage();

    await chooseFromRowMenu(user, 'Portafolio Administrable', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar proyecto');
    await user.click(within(dialog).getByRole('button', { name: 'Ocultar en su lugar' }));

    await waitFor(() => expect(patches).toEqual([{ id: 'proj-1', body: { visible: false } }]));
    expect(
      await screen.findByText(
        'Portafolio Administrable quedó oculto. No se borró nada; volvé a mostrarlo con su interruptor.',
      ),
    ).toBeInTheDocument();
    const row = within(projects).getByText('Portafolio Administrable').closest('li')!;
    expect(row).toHaveAttribute('data-visible', 'false');
    expect(within(row).getByText('Oculto')).toBeInTheDocument();
    expect(deletes).toBe(0);
    // La fila sigue en la lista: el foco vuelve a su «Más».
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Más acciones de Portafolio Administrable' }),
      ).toHaveFocus(),
    );
  });

  it('Falla al ocultar: la fila vuelve a visible y se avisa', async () => {
    server.use(
      http.patch(`${API}/admin/projects/:id`, () =>
        HttpResponse.json({ message: 'boom' }, { status: 500 }),
      ),
      withProfiles(),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const projects = await openPage();

    await chooseFromRowMenu(user, 'Portafolio Administrable', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar proyecto');
    await user.click(within(dialog).getByRole('button', { name: 'Ocultar en su lugar' }));

    expect(
      await screen.findByText('No se pudo cambiar la visibilidad de Portafolio Administrable'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(within(projects).getByText('Portafolio Administrable').closest('li')).toHaveAttribute(
        'data-visible',
        'true',
      ),
    );
    expect(screen.queryByText(/quedó oculto/)).toBeNull();
  });

  it('Nada se reescribe: confirmar envía solo el DELETE y ningún PATCH a perfiles', async () => {
    const calls: string[] = [];
    server.use(
      http.delete(`${API}/admin/projects/:id`, ({ params }) => {
        calls.push(`DELETE ${String(params.id)}`);
        return new HttpResponse(null, { status: 204 });
      }),
      http.patch(`${API}/admin/curated-profiles/:id`, ({ params }) => {
        calls.push(`PATCH perfil ${String(params.id)}`);
        return HttpResponse.json(OVERRIDES);
      }),
      withProfiles(),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Portafolio Administrable', 'Borrar');
    await confirmDelete(user);

    await waitFor(() => expect(calls).toEqual(['DELETE proj-1']));
    expect(await screen.findByText('Proyecto borrado')).toBeInTheDocument();
  });

  it('Ya oculto: no ofrece Ocultar en su lugar y lo dice', async () => {
    server.use(withProfiles(), ...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Bot de Pagos', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar proyecto');

    expect(within(dialog).queryByRole('button', { name: 'Ocultar en su lugar' })).toBeNull();
    expect(dialog).toHaveTextContent('Ya está oculto en el portafolio.');
  });

  it('Borrar una fila del medio: el foco pasa a la siguiente y se anuncia', async () => {
    let list = [...ADMIN_PROJECTS, makeAdminProject({ id: 'proj-3', name: 'Tercero', order: 2 })];
    server.use(
      http.get(`${API}/admin/projects`, () => HttpResponse.json(list)),
      http.delete(`${API}/admin/projects/:id`, ({ params }) => {
        list = list.filter((project) => project.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      }),
      withProfiles([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Bot de Pagos', 'Borrar');
    await confirmDelete(user);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Más acciones de Tercero' })).toHaveFocus(),
    );
    expect(screen.getByText('Bot de Pagos se borró.')).toBeInTheDocument();
  });

  it('Borrar la última: el foco queda en la acción del estado vacío', async () => {
    let list = [makeAdminProject()];
    server.use(
      http.get(`${API}/admin/projects`, () => HttpResponse.json(list)),
      http.delete(`${API}/admin/projects/:id`, () => {
        list = [];
        return new HttpResponse(null, { status: 204 });
      }),
      withProfiles([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Portafolio Administrable', 'Borrar');
    await confirmDelete(user);

    const empty = (await screen.findByText('Todavía no hay proyectos')).parentElement!;
    await waitFor(() =>
      expect(within(empty).getByRole('button', { name: 'Nuevo proyecto' })).toHaveFocus(),
    );
  });
});

describe('ProyectosPage — repositorios y enlaces', () => {
  it('Repositorio con evidencia: el diálogo avisa que también se borra la de GitHub', async () => {
    server.use(
      http.get(`${API}/admin/featured-repositories`, () =>
        HttpResponse.json([
          makeAdminRepository({ evidence: makeAdminEvidence() }),
          makeAdminRepository({ id: 'repo-2', name: 'sin-evidencia', evidence: null }),
        ]),
      ),
      withProfiles([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/proyectos' });
    await screen.findByText('reservas-api');

    await chooseFromRowMenu(user, 'reservas-api', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar repositorio');
    expect(dialog).toHaveTextContent('También se borra su evidencia de GitHub.');
    expect(dialog).toHaveTextContent('Ningún perfil curado elige este repositorio a mano.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    await chooseFromRowMenu(user, 'sin-evidencia', 'Borrar');
    const sin = await readyDeleteDialog('Borrar repositorio');
    expect(sin).not.toHaveTextContent('evidencia de GitHub');
  });

  it('Enlace social: ofrece Ocultar en su lugar y no calcula impacto', async () => {
    let profilesRequested = 0;
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => {
        profilesRequested += 1;
        return HttpResponse.json([]);
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/proyectos' });
    await screen.findByText('GitHub');

    await chooseFromRowMenu(user, 'GitHub', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar enlace social' });
    expect(within(dialog).getByRole('button', { name: 'Ocultar en su lugar' })).toBeInTheDocument();
    expect(dialog).not.toHaveTextContent('perfil curado');
    expect(profilesRequested).toBe(0);
  });
});
