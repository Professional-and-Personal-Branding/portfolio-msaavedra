import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { ADMIN } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { expirableSession } from '@/test/reauth-helpers';
import { useReauthStore } from './reauth-store';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

let session: ReturnType<typeof expirableSession>;
let requests: string[];
const record = ({ request }: { request: Request }) =>
  void requests.push(`${request.method} ${new URL(request.url).pathname}`);

beforeEach(() => {
  session = expirableSession();
  requests = [];
  server.events.on('request:start', record);
  server.use(...session.handlers, ...adminHandlers);
});
afterEach(() => server.events.removeAllListeners());

/** Abre una pantalla con la sesión vigente y espera a que la pestaña la haya comprobado. */
async function openScreen(route = '/admin/cuenta') {
  renderWithProviders(<AppRouter />, { route });
  await screen.findByRole('heading', { level: 1, name: 'Cuenta' });
  await waitFor(() => expect(useReauthStore.getState().hadSession).toBe(true));
}

/** Vence la sesión y abre el diálogo, como lo haría un 401 de una escritura. */
function expireNow() {
  session.state.expired = true;
  act(() => useReauthStore.getState().expire());
}

const dialog = () => screen.findByRole('alertdialog', { name: 'Tu sesión venció' });

describe('ReauthDialog', () => {
  it('es un alertdialog con el email en solo lectura y la contraseña enfocada', async () => {
    await openScreen();
    expireNow();
    const box = await dialog();

    expect(box).toHaveAttribute('role', 'alertdialog');
    expect(within(box).getByLabelText('Email')).toHaveAttribute('readonly');
    expect(within(box).getByLabelText('Email')).toHaveValue(ADMIN.email);
    await waitFor(() => expect(within(box).getByLabelText('Contraseña')).toHaveFocus());
    expect(within(box).getByRole('button', { name: 'Volver a entrar' })).toBeInTheDocument();
    expect(within(box).getByRole('button', { name: 'Ir al login' })).toBeInTheDocument();
    expect(within(box).queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
  });

  it('volver a entrar: login con el email de la sesión, cierra, vuelve a pedir /me y conserva la ruta', async () => {
    const user = userEvent.setup();
    const bodies: unknown[] = [];
    server.use(
      http.post(`${API}/auth/login`, async ({ request }) => {
        bodies.push(await request.json());
        session.state.expired = false;
        return HttpResponse.json({
          accessToken: 'jwt.secreto.aqui',
          tokenType: 'Bearer',
          expiresIn: 86400,
          user: ADMIN,
        });
      }),
    );
    await openScreen();
    // Lo que el owner estaba escribiendo no se pierde.
    await user.type(screen.getByLabelText('Contraseña actual'), 'lo-que-escribia');
    expireNow();
    const box = await dialog();
    const meBefore = requests.filter((r) => r === 'GET /api/auth/me').length;

    await user.type(within(box).getByLabelText('Contraseña'), 'clave-de-prueba');
    await user.click(within(box).getByRole('button', { name: 'Volver a entrar' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(bodies).toEqual([{ email: ADMIN.email, password: 'clave-de-prueba' }]);
    await waitFor(() =>
      expect(requests.filter((r) => r === 'GET /api/auth/me').length).toBeGreaterThan(meBefore),
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Cuenta' })).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña actual')).toHaveValue('lo-que-escribia');
    expect(useReauthStore.getState().status).toBe('active');
  });

  it('contraseña incorrecta: «Email o contraseña incorrectos» en un alert y el diálogo sigue', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 }),
      ),
    );
    await openScreen();
    expireNow();
    const box = await dialog();

    await user.type(within(box).getByLabelText('Contraseña'), 'mala');
    await user.click(within(box).getByRole('button', { name: 'Volver a entrar' }));

    expect(await within(box).findByRole('alert')).toHaveTextContent(
      'Email o contraseña incorrectos',
    );
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('demasiados intentos: muestra el mensaje de la API y el diálogo sigue', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json(
          { statusCode: 429, message: 'Demasiados intentos, esperá un minuto' },
          { status: 429 },
        ),
      ),
    );
    await openScreen();
    expireNow();
    const box = await dialog();

    await user.type(within(box).getByLabelText('Contraseña'), 'x');
    await user.click(within(box).getByRole('button', { name: 'Volver a entrar' }));

    expect(await within(box).findByRole('alert')).toHaveTextContent(
      'Demasiados intentos, esperá un minuto',
    );
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('Escape no lo cierra y el foco sigue dentro', async () => {
    const user = userEvent.setup();
    await openScreen();
    expireNow();
    const box = await dialog();
    await waitFor(() => expect(within(box).getByLabelText('Contraseña')).toHaveFocus());

    await user.keyboard('{Escape}');

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(box).toContainElement(document.activeElement as HTMLElement);
  });

  it('Ir al login: navega al login y, al entrar, vuelve a la ruta anterior con su query', async () => {
    const user = userEvent.setup();
    await openScreen('/admin/cuenta?probando=1');
    expireNow();
    const box = await dialog();

    await user.click(within(box).getByRole('button', { name: 'Ir al login' }));

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    // Sin sesión establecida en la pestaña: un 401 posterior vuelve a ser una redirección.
    expect(useReauthStore.getState().hadSession).toBe(false);

    await user.type(screen.getByLabelText('Email'), ADMIN.email);
    await user.type(screen.getByLabelText('Contraseña'), 'clave-de-prueba');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Cuenta' })).toBeInTheDocument();
    expect(session.state.logins).toBe(1);
  });

  it('otra pestaña renovó la sesión: al volver se cierra sin enviar ningún login', async () => {
    await openScreen();
    expireNow();
    await dialog();
    // En la otra pestaña se entró: la cookie es la misma y `/me` vuelve a responder 200.
    session.state.expired = false;
    const meBefore = requests.filter((r) => r === 'GET /api/auth/me').length;

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(requests.filter((r) => r === 'GET /api/auth/me').length).toBeGreaterThan(meBefore);
    expect(session.state.logins).toBe(0);
    expect(requests).not.toContain('POST /api/auth/login');
  });

  it('otro administrador: no se reintenta nada, se descarta la caché y se va a /admin', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/auth/login`, () => {
        session.state.expired = false;
        return HttpResponse.json({
          accessToken: 'jwt',
          tokenType: 'Bearer',
          expiresIn: 86400,
          user: { ...ADMIN, id: 'otro-admin', email: 'otro@example.com' },
        });
      }),
    );
    await openScreen();
    expireNow();
    const box = await dialog();

    await user.type(within(box).getByLabelText('Contraseña'), 'clave');
    await user.click(within(box).getByRole('button', { name: 'Volver a entrar' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('no guarda contraseñas ni tokens en el almacenamiento', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/auth/login`, () => {
        session.state.expired = false;
        return HttpResponse.json({
          accessToken: 'jwt.secreto.aqui',
          tokenType: 'Bearer',
          expiresIn: 86400,
          user: ADMIN,
        });
      }),
    );
    await openScreen();
    expireNow();
    const box = await dialog();

    await user.type(within(box).getByLabelText('Contraseña'), 'clave-secreta-de-prueba');
    await user.click(within(box).getByRole('button', { name: 'Volver a entrar' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(JSON.stringify(localStorage)).not.toContain('clave-secreta');
  });
});

describe('ReauthDialog desde «Renovar sesión»', () => {
  const renewDialog = () => screen.findByRole('alertdialog', { name: 'Renovar la sesión' });

  it('Cancelar la cierra sin enviar ningún login y la sesión sigue', async () => {
    const user = userEvent.setup();
    await openScreen();
    act(() => useReauthStore.getState().openRenew());
    const box = await renewDialog();

    await user.click(within(box).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(session.state.logins).toBe(0);
    expect(useReauthStore.getState().status).toBe('active');
  });

  it('Escape sí la cierra, porque la sesión todavía vale', async () => {
    const user = userEvent.setup();
    await openScreen();
    act(() => useReauthStore.getState().openRenew());
    await renewDialog();

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('al volver a la pestaña no se cierra sola: /me ya responde 200 y todavía no entró', async () => {
    await openScreen();
    act(() => useReauthStore.getState().openRenew());
    await renewDialog();

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(screen.getByRole('alertdialog', { name: 'Renovar la sesión' })).toBeInTheDocument();
  });
});
