import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers, anonymousHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { renderWithRouter } from '@/test/render-with-router';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('AdminShell', () => {
  it('la navegación ofrece las ocho secciones, agrupadas por frecuencia de cambio', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });

    // En escritorio y en el menú móvil se usa la misma lista: basta la primera.
    const [nav] = screen.getAllByRole('navigation', { name: 'Secciones' });
    const links = within(nav!).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Dashboard',
      'Portada',
      'Experiencias',
      'Skills',
      'Formación',
      'Proyectos',
      'Perfiles curados',
      'Postulaciones',
      'Revisión',
    ]);
    // D25 de `add-integrations-foundation`: Integraciones no suma un ítem a la barra.
    expect(within(nav!).queryByRole('link', { name: 'Integraciones' })).toBeNull();
    expect(within(nav!).getByRole('link', { name: 'Revisión' })).toHaveAttribute(
      'href',
      '/admin/revision',
    );
    expect(within(nav!).getByRole('link', { name: 'Formación' })).toHaveAttribute(
      'href',
      '/admin/formacion',
    );
  });
});

// fix-admin-quick-frictions (D9): menú Cuenta.
describe('AdminShell — menú Cuenta', () => {
  it('muestra quién está conectado y ofrece Cuenta y contraseña', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin');
    await screen.findByRole('heading', { name: 'Dashboard' });

    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    expect(await screen.findByText('Ada Administradora')).toBeVisible();
    expect(screen.getByText('admin@example.com')).toBeVisible();
    expect(screen.queryByRole('menuitem', { name: 'Integraciones' })).toBeNull();

    await user.click(screen.getByRole('menuitem', { name: 'Cuenta y contraseña' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/cuenta'));
  });

  it('Cerrar sesión desde el menú llama al logout y vuelve al login', async () => {
    let logouts = 0;
    server.use(
      http.post(`${API}/auth/logout`, () => {
        logouts += 1;
        return new HttpResponse(null, { status: 204 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin');
    await screen.findByRole('heading', { name: 'Dashboard' });

    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    server.use(...anonymousHandlers);
    await user.click(await screen.findByRole('menuitem', { name: 'Cerrar sesión' }));

    await waitFor(() => expect(logouts).toBe(1));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/login'));
  });

  it('con teclado: Enter abre, las flechas recorren, Escape cierra y el foco vuelve al disparador', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    renderWithRouter(<AppRouter />, '/admin');
    await screen.findByRole('heading', { name: 'Dashboard' });

    const trigger = screen.getByRole('button', { name: 'Cuenta' });
    trigger.focus();
    await user.keyboard('{Enter}');
    const first = await screen.findByRole('menuitem', { name: 'Cuenta y contraseña' });
    await waitFor(() => expect(screen.getByRole('menu')).toBeVisible());
    await user.keyboard('{ArrowDown}');
    const focused = document.activeElement;
    expect([first, screen.getByRole('menuitem', { name: 'Cerrar sesión' })]).toContain(focused);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });
});

// add-admin-ui-kit (D6): los avisos suben mientras haya una barra fija montada.
describe('AdminShell — avisos y barra fija', () => {
  it('El aviso no tapa la barra: el desplazamiento inferior sube y vuelve al desmontarla', async () => {
    const { StickyActionBar } = await import('./StickyActionBar');
    const { AdminShell } = await import('./AdminShell');
    const { notifySuccess } = await import('./use-admin-api');
    const offset = () =>
      (
        document.querySelector('[data-sonner-toaster]') as HTMLElement | null
      )?.style.getPropertyValue('--offset-bottom');

    const { rerender } = renderWithProviders(
      <AdminShell>
        <StickyActionBar dirty saving={false} saveLabel="Guardar" />
      </AdminShell>,
    );
    notifySuccess('Guardado');
    await screen.findByText('Guardado');
    await waitFor(() => expect(offset()).toBe('calc(var(--admin-action-bar-h) + 24px)'));

    rerender(
      <AdminShell>
        <p>Sin barra</p>
      </AdminShell>,
    );
    await waitFor(() => expect(offset()).toBe('24px'));
  });
});
