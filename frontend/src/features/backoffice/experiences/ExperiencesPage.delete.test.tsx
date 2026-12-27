import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/shared/components/ui/toast';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import {
  ADMIN_EXPERIENCES,
  makeAdminCuratedProfile,
  makeAdminExperience,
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

const openPage = async (route = '/admin/experiencias') => {
  renderWithProviders(<AppRouter />, { route });
  await screen.findByRole('heading', { name: 'Experiencias' });
  await screen.findAllByRole('listitem');
};

const withProfiles = (...profiles: ReturnType<typeof makeAdminCuratedProfile>[]) =>
  http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json(profiles));

describe('ExperiencesPage — borrar con impacto', () => {
  it('Sin referencias: «Ningún perfil curado elige esta experiencia a mano.»', async () => {
    server.use(withProfiles(makeAdminCuratedProfile()), ...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Acme Corp', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar experiencia');

    await waitFor(() =>
      expect(dialog).toHaveTextContent('Ningún perfil curado elige esta experiencia a mano.'),
    );
    expect(dialog).toHaveTextContent('También deja de verse donde entraba por sus tags.');
    expect(dialog).not.toHaveTextContent('huérfanas');
  });

  it('Incluida por 3 perfiles y archivada por otro: los nombra y cuenta el archivado', async () => {
    const mk = (id: string, title: string, extra = {}) =>
      makeAdminCuratedProfile({
        id,
        title: { es: title, en: title },
        includeIds: ['exp-1'],
        ...extra,
      });
    server.use(
      withProfiles(
        mk('a', 'Uno'),
        mk('b', 'Dos'),
        mk('c', 'Tres'),
        mk('d', 'Viejo', { archivedAt: '2026-01-01T00:00:00.000Z' }),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Acme Corp', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar experiencia');
    await waitFor(() =>
      expect(dialog).toHaveTextContent(
        '3 perfiles curados incluyen esta experiencia a mano: Uno, Dos y Tres. Dejará de verse ahí.',
      ),
    );
    expect(dialog).toHaveTextContent('Además lo referencia 1 perfil archivado.');
  });

  it('Borrar una fila del medio: el foco pasa a la siguiente y se anuncia', async () => {
    let list = [...ADMIN_EXPERIENCES];
    server.use(
      http.get(`${API}/admin/experiences`, () => HttpResponse.json(list)),
      http.delete(`${API}/admin/experiences/:id`, ({ params }) => {
        list = list.filter((experience) => experience.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      }),
      withProfiles(),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Globex', 'Borrar');
    await confirmDelete(user);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Más acciones de Initech' })).toHaveFocus(),
    );
    expect(await screen.findByText('Globex se borró.')).toBeInTheDocument();
  });

  it('Ocultar sin filtro: la fila sigue «Oculta» y el foco vuelve a su «Más»', async () => {
    let list = [...ADMIN_EXPERIENCES];
    const patches: unknown[] = [];
    server.use(
      http.get(`${API}/admin/experiences`, () => HttpResponse.json(list)),
      http.patch(`${API}/admin/experiences/:id`, async ({ request, params }) => {
        patches.push(await request.json());
        list = list.map((e) => (e.id === params.id ? { ...e, visible: false } : e));
        return HttpResponse.json(makeAdminExperience({ visible: false }));
      }),
      withProfiles(),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Acme Corp', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar experiencia');
    await user.click(within(dialog).getByRole('button', { name: 'Ocultar en su lugar' }));

    await waitFor(() => expect(patches).toEqual([{ visible: false }]));
    expect(
      await screen.findByText(
        'Acme Corp quedó oculta. No se borró nada; volvé a mostrarla con su interruptor.',
      ),
    ).toBeInTheDocument();
    const row = screen.getByRole('button', { name: 'Más acciones de Acme Corp' }).closest('li')!;
    await waitFor(() => expect(within(row).getByText('Oculta')).toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Más acciones de Acme Corp' })).toHaveFocus(),
    );
  });

  it('Ocultar con el filtro Visibles: la fila sale y el foco pasa a la vecina', async () => {
    let list = [...ADMIN_EXPERIENCES];
    server.use(
      http.get(`${API}/admin/experiences`, () => HttpResponse.json(list)),
      http.patch(`${API}/admin/experiences/:id`, ({ params }) => {
        list = list.map((e) => (e.id === params.id ? { ...e, visible: false } : e));
        return HttpResponse.json(makeAdminExperience({ visible: false }));
      }),
      withProfiles(),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage('/admin/experiencias?estado=visibles');

    await chooseFromRowMenu(user, 'Acme Corp', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar experiencia');
    await user.click(within(dialog).getByRole('button', { name: 'Ocultar en su lugar' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Más acciones de Acme Corp' })).toBeNull(),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Más acciones de Globex' })).toHaveFocus(),
    );
  });

  it('Ya oculta: sin Ocultar en su lugar y con el aviso', async () => {
    server.use(withProfiles(), ...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Initech', 'Borrar');
    const dialog = await readyDeleteDialog('Borrar experiencia');
    expect(within(dialog).queryByRole('button', { name: 'Ocultar en su lugar' })).toBeNull();
    expect(dialog).toHaveTextContent('Ya está oculto en el portafolio.');
  });

  it('Falla el DELETE: la fila sigue y el foco vuelve a su «Más»', async () => {
    server.use(
      http.delete(`${API}/admin/experiences/:id`, () =>
        HttpResponse.json({ message: 'boom' }, { status: 500 }),
      ),
      withProfiles(),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await chooseFromRowMenu(user, 'Globex', 'Borrar');
    await confirmDelete(user);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Más acciones de Globex' })).toHaveFocus(),
    );
  });
});
