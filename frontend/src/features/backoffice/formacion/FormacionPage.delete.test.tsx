import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/shared/components/ui/toast';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import {
  ADMIN_CERTIFICATIONS,
  ADMIN_EDUCATION,
  makeAdminCertification,
  makeAdminEducation,
} from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { chooseFromRowMenu, confirmDelete } from '@/test/row-menu';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  toast.dismiss();
});
afterAll(() => server.close());

const open = async () => {
  renderWithProviders(<AppRouter />, { route: '/admin/formacion' });
  await screen.findByText('Ingeniería de Sistemas');
};

describe('FormacionPage — borrar sin impacto', () => {
  it('no calcula impacto: formación y certificaciones no se referencian desde los perfiles', async () => {
    let profilesRequested = 0;
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => {
        profilesRequested += 1;
        return HttpResponse.json([]);
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'Ingeniería de Sistemas', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar formación' });
    expect(dialog).not.toHaveTextContent('perfil curado');
    expect(profilesRequested).toBe(0);
  });

  it('Ocultar una formación visible desde el diálogo: PATCH con solo visible y aviso', async () => {
    let list = [...ADMIN_EDUCATION];
    const patches: unknown[] = [];
    let deletes = 0;
    server.use(
      http.get(`${API}/admin/education`, () => HttpResponse.json(list)),
      http.patch(`${API}/admin/education/:id`, async ({ request, params }) => {
        patches.push(await request.json());
        list = list.map((item) => (item.id === params.id ? { ...item, visible: false } : item));
        return HttpResponse.json(makeAdminEducation({ visible: false }));
      }),
      http.delete(`${API}/admin/education/:id`, () => {
        deletes += 1;
        return new HttpResponse(null, { status: 204 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'Ingeniería de Sistemas', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar formación' });
    await user.click(within(dialog).getByRole('button', { name: 'Ocultar en su lugar' }));

    await waitFor(() => expect(patches).toEqual([{ visible: false }]));
    expect(
      await screen.findByText(
        'Ingeniería de Sistemas quedó oculto. No se borró nada; volvé a mostrarlo con su interruptor.',
      ),
    ).toBeInTheDocument();
    expect(deletes).toBe(0);
  });

  it('Ya oculto: una formación oculta no ofrece Ocultar en su lugar', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'Maestría en Arquitectura de Software', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar formación' });
    expect(within(dialog).queryByRole('button', { name: 'Ocultar en su lugar' })).toBeNull();
    expect(dialog).toHaveTextContent('Ya está oculto en el portafolio.');
  });

  it('Certificación oculta: sin Ocultar en su lugar', async () => {
    server.use(
      http.get(`${API}/admin/certifications`, () =>
        HttpResponse.json([
          ...ADMIN_CERTIFICATIONS,
          makeAdminCertification({
            id: 'cert-3',
            name: { es: 'Oculta', en: 'Hidden' },
            visible: false,
          }),
        ]),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'Oculta', 'Borrar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar certificación' });
    expect(within(dialog).queryByRole('button', { name: 'Ocultar en su lugar' })).toBeNull();
    expect(dialog).toHaveTextContent('Ya está oculto en el portafolio.');
  });

  it('Borrar la primera certificación: el foco pasa al «Más» de la siguiente', async () => {
    let list = [...ADMIN_CERTIFICATIONS];
    server.use(
      http.get(`${API}/admin/certifications`, () => HttpResponse.json(list)),
      http.delete(`${API}/admin/certifications/:id`, ({ params }) => {
        list = list.filter((item) => item.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await open();

    await chooseFromRowMenu(user, 'Scrum Master', 'Borrar');
    await confirmDelete(user);

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Más acciones de Arquitecto Cloud' }),
      ).toHaveFocus(),
    );
    expect(await screen.findByText('Scrum Master se borró.')).toBeInTheDocument();
  });
});
