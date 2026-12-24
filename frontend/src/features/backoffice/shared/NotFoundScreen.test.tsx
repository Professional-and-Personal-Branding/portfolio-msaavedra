import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithRouter } from '@/test/render-with-router';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Pantalla inexistente del panel', () => {
  it('una dirección desconocida muestra el h1, conserva la barra y la URL', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin/postulacion');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Esta pantalla no existe' }),
    ).toBeVisible();
    expect(
      screen.getByText('La dirección no corresponde a ninguna pantalla del panel.'),
    ).toBeVisible();
    expect(screen.getAllByRole('navigation', { name: 'Secciones' }).length).toBeGreaterThan(0);
    expect(router.state.location.pathname).toBe('/admin/postulacion');

    await user.click(screen.getByRole('link', { name: 'Ir al Dashboard' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'));
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('una pantalla real (Integraciones) no muestra el estado', async () => {
    server.use(...adminHandlers);
    renderWithRouter(<AppRouter />, '/admin/integraciones');
    expect(await screen.findByRole('heading', { name: 'Integraciones' })).toBeInTheDocument();
    expect(screen.queryByText('Esta pantalla no existe')).not.toBeInTheDocument();
  });
});
