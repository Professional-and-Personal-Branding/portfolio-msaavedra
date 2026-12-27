import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/shared/components/ui/toast';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeApplication } from '@/test/fixtures/applications';
import { makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { chooseFromRowMenu, confirmDelete } from '@/test/row-menu';
import type { ShareLink } from '../shared/admin-types';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  toast.dismiss();
});
afterAll(() => server.close());

const link = (id: string, revokedAt: string | null = null): ShareLink => ({
  id,
  code: `codigo${id}`.padEnd(10, '0').slice(0, 10),
  label: `Enlace ${id}`,
  portal: null,
  kind: 'MANUAL',
  createdAt: '2026-10-20T10:00:00.000Z',
  revokedAt,
  opens: 0,
  lastOpenedAt: null,
});

const PERFIL = makeAdminCuratedProfile({
  id: 'cp-1',
  slug: 'ejemplo-dirigido',
  title: { es: 'Dirigido', en: 'Directed' },
  views: 12,
});
const OTRO = makeAdminCuratedProfile({
  id: 'cp-2',
  slug: 'otro',
  title: { es: 'Otro', en: 'Other' },
});

const open = async () => {
  renderWithProviders(<AppRouter />, { route: '/admin/perfiles' });
  await screen.findByRole('link', { name: 'Editar ejemplo-dirigido' });
};

describe('ProfilesPage — borrar con lo que se pierde', () => {
  it('Acciones a la vista en Perfiles: Abrir y Editar a la vista; Duplicar y Borrar solo en «Más»', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([PERFIL])),
      ...adminHandlers,
    );
    await open();

    expect(
      screen.getByRole('link', { name: 'Abrir ejemplo-dirigido en el portafolio' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Editar ejemplo-dirigido' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Más acciones de ejemplo-dirigido' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Duplicar ejemplo-dirigido' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Borrar ejemplo-dirigido' })).toBeNull();
  });

  it('Perfil con enlaces y postulaciones: cuenta visitas, enlaces activos y postulaciones vinculadas', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([PERFIL, OTRO])),
      http.get(`${API}/admin/curated-profiles/:id/share-links`, () =>
        HttpResponse.json([link('a'), link('b'), link('c', '2026-11-01T00:00:00.000Z')]),
      ),
      http.get(`${API}/admin/applications`, () =>
        HttpResponse.json([
          makeApplication({ id: 'ap-1', curatedProfileId: 'cp-1' }),
          makeApplication({ id: 'ap-2', curatedProfileId: 'cp-2' }),
        ]),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'ejemplo-dirigido', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar perfil curado' });
    await waitFor(() =>
      expect(dialog).toHaveTextContent(
        'Se pierden 12 visitas registradas y 2 enlaces de seguimiento activos; 1 postulación queda sin perfil vinculado.',
      ),
    );
  });

  it('Sin enlaces ni postulaciones: omite las cifras en cero', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([PERFIL])),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'ejemplo-dirigido', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar perfil curado' });
    await waitFor(() => expect(dialog).toHaveTextContent('Se pierden 12 visitas registradas.'));
    expect(dialog).not.toHaveTextContent('enlaces de seguimiento activos');
    expect(dialog).not.toHaveTextContent('sin perfil vinculado');
  });

  it('Los datos extra fallan: avisa y Borrar queda habilitado', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([PERFIL])),
      http.get(`${API}/admin/applications`, () =>
        HttpResponse.json({ message: 'boom' }, { status: 500 }),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'ejemplo-dirigido', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar perfil curado' });
    await waitFor(() =>
      expect(dialog).toHaveTextContent('No se pudo comprobar los enlaces y las postulaciones.'),
    );
    expect(within(dialog).getByRole('button', { name: 'Borrar' })).toBeEnabled();
  });

  it('Archivar en su lugar: POST …/archive, ningún DELETE y la fila sale de Activos', async () => {
    let list = [PERFIL, OTRO];
    const calls: string[] = [];
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json(list)),
      http.post(`${API}/admin/curated-profiles/:id/archive`, ({ params }) => {
        calls.push(`archive ${String(params.id)}`);
        list = list.map((p) =>
          p.id === params.id ? { ...p, archivedAt: '2026-12-01T00:00:00.000Z' } : p,
        );
        return HttpResponse.json({ ...PERFIL, archivedAt: '2026-12-01T00:00:00.000Z' });
      }),
      http.delete(`${API}/admin/curated-profiles/:id`, () => {
        calls.push('delete');
        return new HttpResponse(null, { status: 204 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'ejemplo-dirigido', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar perfil curado' });
    await user.click(within(dialog).getByRole('button', { name: 'Archivar en su lugar' }));

    expect(await screen.findByText('Dirigido quedó archivado.')).toBeInTheDocument();
    expect(calls).toEqual(['archive cp-1']);
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Editar ejemplo-dirigido' })).toBeNull(),
    );
    // La fila salió de *Activos*: el foco pasa al «Más» de la vecina.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Más acciones de otro' })).toHaveFocus(),
    );
  });

  it('Ya archivado: no ofrece Archivar en su lugar', async () => {
    const archivado = { ...PERFIL, archivedAt: '2026-10-01T00:00:00.000Z' };
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([archivado])),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles?estado=archivados' });
    await screen.findByRole('link', { name: 'Editar ejemplo-dirigido' });

    await chooseFromRowMenu(user, 'ejemplo-dirigido', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar perfil curado' });
    expect(within(dialog).queryByRole('button', { name: 'Archivar en su lugar' })).toBeNull();
  });

  it('Borrar confirma con un solo DELETE', async () => {
    let list = [PERFIL, OTRO];
    const calls: string[] = [];
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json(list)),
      http.delete(`${API}/admin/curated-profiles/:id`, ({ params }) => {
        calls.push(`delete ${String(params.id)}`);
        list = list.filter((p) => p.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'ejemplo-dirigido', 'Borrar');
    await confirmDelete(user);

    await waitFor(() => expect(calls).toEqual(['delete cp-1']));
    expect(await screen.findByText('Perfil borrado')).toBeInTheDocument();
  });

  it('Duplicar sigue con su confirmación neutral', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([PERFIL])),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'ejemplo-dirigido', 'Duplicar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Duplicar perfil curado' });
    expect(dialog.querySelector('h2 svg')).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Archivar en su lugar' })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  });
});
