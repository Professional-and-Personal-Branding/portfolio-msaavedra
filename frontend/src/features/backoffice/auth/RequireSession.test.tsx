import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers';
import { AppRouter } from '@/app/router';
import { API, http, server } from '@/test/msw';
import { adminHandlers, anonymousHandlers, unauthorized } from '@/test/msw-admin';
import { expirableSession } from '@/test/reauth-helpers';
import { renderWithProviders } from '@/test/render';
import { useReauthStore } from './reauth-store';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(() => useReauthStore.getState().reset());

describe('RequireSession', () => {
  it('sesión válida tras recargar: renderiza la pantalla pedida sin pasar por el login', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin/experiencias' });

    expect(await screen.findByRole('heading', { name: 'Experiencias' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Entrar' })).not.toBeInTheDocument();
    await waitFor(() => expect(useReauthStore.getState().hadSession).toBe(true));
    expect(useReauthStore.getState().email).toBe('admin@example.com');
  });

  it('sin sesión: redirige al login', async () => {
    server.use(...anonymousHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles' });

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('recargar con la sesión vencida: redirige al login porque la pestaña nueva no tenía sesión', async () => {
    const session = expirableSession();
    session.state.expired = true;
    server.use(...session.handlers, ...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles/cp-1' });

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(useReauthStore.getState().hadSession).toBe(false);
  });

  it('sesión caducada durante el uso: la pantalla sigue montada, con el mismo valor, y aparece el diálogo', async () => {
    const session = expirableSession();
    server.use(
      ...session.handlers,
      http.post(`${API}/auth/password`, () => unauthorized()),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    // Con el cliente real de la app: el 401 de la mutación invalida la sesión.
    const router = createMemoryRouter([{ path: '*', element: <AppRouter /> }], {
      initialEntries: ['/admin/cuenta'],
    });
    render(
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>,
    );
    await screen.findByRole('heading', { level: 1, name: 'Cuenta' });
    await waitFor(() => expect(useReauthStore.getState().hadSession).toBe(true));
    await user.type(screen.getByLabelText('Contraseña actual'), 'lo-escrito');

    // La sesión vence: el próximo envío recibe 401 y `/me` también.
    session.state.expired = true;
    await user.type(screen.getByLabelText('Nueva contraseña'), 'una-nueva-bien-larga');
    await user.type(screen.getByLabelText('Repetí la nueva contraseña'), 'una-nueva-bien-larga');
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Tu sesión venció' });
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Cuenta', hidden: true }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña actual')).toHaveValue('lo-escrito');
  });
});
