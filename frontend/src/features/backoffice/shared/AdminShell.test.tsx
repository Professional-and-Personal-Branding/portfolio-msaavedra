import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { adminCookie, resetAdminPreferences } from '@/test/admin-preferences';
import { makeAdminExperience, makeCvConsistency, makeCvIssue } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers, anonymousHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { renderWithRouter } from '@/test/render-with-router';
import { queryPageAlert } from '@/test/page-alert';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => resetAdminPreferences());
afterEach(() => {
  server.resetHandlers();
  resetAdminPreferences();
  window.history.pushState({}, '', '/');
});
afterAll(() => server.close());

describe('AdminShell', () => {
  it('la navegación ofrece las secciones agrupadas y Cuenta al final', async () => {
    // Sin hallazgos no hay contador: la lista de textos no depende de cuándo llega la revisión.
    server.use(
      http.get(`${API}/admin/consistency`, () =>
        HttpResponse.json(makeCvConsistency({ issues: [] })),
      ),
      ...adminHandlers,
    );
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
      'Cuenta',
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
    expect([first, screen.getByRole('menuitemradio', { name: 'Sistema' })]).toContain(focused);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });
});

// restyle-admin-shell-and-components (D2): tema del panel con preferencia en cookie.
describe('AdminShell — tema del panel', () => {
  const shellTheme = () => document.querySelector('[data-theme]')!.getAttribute('data-theme');

  it('sin cookie sigue al sistema: con matchMedia claro usa admin-light', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    // jsdom informa `matches: false` para `prefers-color-scheme: dark`.
    expect(shellTheme()).toBe('admin-light');
  });

  it('Elegir Claro: «Claro» queda marcado, la cookie admin_theme=light existe y no se toca el almacenamiento web', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    const local = vi.spyOn(Storage.prototype, 'setItem');
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });

    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Oscuro' }));
    await waitFor(() => expect(shellTheme()).toBe('admin-dark'));
    expect(adminCookie('admin_theme')).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Claro' }));
    await waitFor(() => expect(shellTheme()).toBe('admin-light'));
    expect(adminCookie('admin_theme')).toBe('light');

    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    expect(await screen.findByRole('menuitemradio', { name: 'Claro' })).toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'Sistema' })).not.toBeChecked();

    // Nunca localStorage ni sessionStorage (P6 y `CLAUDE.md`).
    expect(local).not.toHaveBeenCalled();
    local.mockRestore();
  });

  it('«Sistema» borra la cookie', async () => {
    document.cookie = 'admin_theme=dark; Path=/admin';
    server.use(...adminHandlers);
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    expect(shellTheme()).toBe('admin-dark');

    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Sistema' }));
    await waitFor(() => expect(adminCookie('admin_theme')).toBeNull());
  });

  it('la cookie existente fija el tema al abrir, también en el login', async () => {
    document.cookie = 'admin_theme=dark; Path=/admin';
    server.use(...anonymousHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin/login' });
    await screen.findByRole('main');
    expect(shellTheme()).toBe('admin-dark');
  });

  it('el tema del panel no cambia con el preset público de la URL', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin?theme=elegant' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    expect(shellTheme()).toBe('admin-light');
  });
});

// add-admin-ui-kit (D6): los avisos suben mientras haya una barra fija montada.
describe('AdminShell — avisos y barra fija', () => {
  it('El aviso no tapa la barra: el desplazamiento inferior sube y vuelve al desmontarla', async () => {
    const { StickyActionBar } = await import('./StickyActionBar');
    const { AdminShell } = await import('./AdminShell');
    const { notifySuccess } = await import('./use-admin-api');
    // La ubicación va por `data-above-bar` y una clase del propio Toaster, sin estilos en línea (D4).
    const aboveBar = () => document.querySelector('[data-toaster]')?.getAttribute('data-above-bar');

    const { rerender } = renderWithProviders(
      <AdminShell>
        <StickyActionBar dirty saving={false} saveLabel="Guardar" />
      </AdminShell>,
    );
    notifySuccess('Guardado');
    await screen.findByText('Guardado');
    await waitFor(() => expect(aboveBar()).toBe('true'));

    rerender(
      <AdminShell>
        <p>Sin barra</p>
      </AdminShell>,
    );
    await waitFor(() => expect(aboveBar()).toBe('false'));
  });
});

// add-curated-profile-health (D12): contador de pendientes junto a Revisión.
describe('AdminShell — contador de Revisión', () => {
  const issuesOf = (errors: number, warnings: number, infos: number) => [
    ...Array.from({ length: errors }, (_, i) =>
      makeCvIssue({ severity: 'error', entityId: `e${i}`, code: 'url.invalid' }),
    ),
    ...Array.from({ length: warnings }, (_, i) =>
      makeCvIssue({ severity: 'warning', entityId: `w${i}` }),
    ),
    ...Array.from({ length: infos }, (_, i) =>
      makeCvIssue({ severity: 'info', entityId: `i${i}`, code: 'certification.expired' }),
    ),
  ];
  const serveReview = (errors: number, warnings: number, infos: number) =>
    server.use(
      http.get(`${API}/admin/consistency`, () =>
        HttpResponse.json(makeCvConsistency({ issues: issuesOf(errors, warnings, infos) })),
      ),
      ...adminHandlers,
    );
  const reviewLink = () => {
    const [nav] = screen.getAllByRole('navigation', { name: 'Secciones' });
    return within(nav!).getByRole('link', { name: /^Revisión/ });
  };

  it('Errores y avisos: muestra 5 con el tono de error y el nombre «Revisión, 2 errores y 3 avisos»', async () => {
    serveReview(2, 3, 4);
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });

    const link = await waitFor(() => {
      const found = reviewLink();
      expect(found).toHaveAccessibleName('Revisión, 2 errores y 3 avisos');
      return found;
    });
    const badge = within(link).getByTestId('review-badge');
    expect(badge).toHaveTextContent('5');
    expect(badge).toHaveClass('text-danger-ink');
    // El número no se lee: lo completa el texto oculto.
    expect(badge).toHaveAttribute('aria-hidden', 'true');
  });

  it('solo avisos: tono de aviso y el nombre sin errores', async () => {
    serveReview(0, 4, 0);
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    await waitFor(() => expect(reviewLink()).toHaveAccessibleName('Revisión, 4 avisos'));
    expect(within(reviewLink()).getByTestId('review-badge')).toHaveClass('text-brand-2-ink');
  });

  it('un solo error va en singular', async () => {
    serveReview(1, 0, 0);
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    await waitFor(() => expect(reviewLink()).toHaveAccessibleName('Revisión, 1 error'));
  });

  it('Solo sugerencias: Revisión no muestra contador', async () => {
    let requests = 0;
    server.use(
      http.get(`${API}/admin/consistency`, () => {
        requests += 1;
        return HttpResponse.json(makeCvConsistency({ issues: issuesOf(0, 0, 3) }));
      }),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    await waitFor(() => expect(requests).toBe(1));
    await waitFor(() => expect(screen.queryByTestId('review-badge')).toBeNull());
    expect(reviewLink()).toHaveAccessibleName('Revisión');
  });

  it('La revisión falla: sin contador y sin ningún mensaje de error', async () => {
    server.use(
      http.get(`${API}/admin/consistency`, () =>
        HttpResponse.json({ statusCode: 500, message: 'boom' }, { status: 500 }),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    // El reintento por defecto del cliente de pruebas puede tardar: se espera a que no quede
    // ninguna consulta en vuelo antes de afirmar la ausencia.
    await waitFor(() => expect(reviewLink()).toHaveAccessibleName('Revisión'));
    expect(screen.queryByTestId('review-badge')).toBeNull();
    expect(queryPageAlert()).toBeNull();
  });

  it('Navegar no repite la petición: Experiencias, Skills y Perfiles hacen un solo GET', async () => {
    let requests = 0;
    server.use(
      http.get(`${API}/admin/consistency`, () => {
        requests += 1;
        return HttpResponse.json(makeCvConsistency({ issues: issuesOf(0, 2, 0) }));
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/experiencias' });
    await screen.findByRole('heading', { name: 'Experiencias' });
    await waitFor(() => expect(reviewLink()).toHaveAccessibleName('Revisión, 2 avisos'));

    const [nav] = screen.getAllByRole('navigation', { name: 'Secciones' });
    await user.click(within(nav!).getByRole('link', { name: 'Skills' }));
    await screen.findByRole('heading', { name: 'Skills' });
    await user.click(within(nav!).getByRole('link', { name: 'Perfiles curados' }));
    await screen.findByRole('heading', { name: 'Perfiles curados' });

    expect(requests).toBe(1);
  });

  it('Una escritura lo refresca: guardar una experiencia vuelve a pedir la revisión', async () => {
    let requests = 0;
    server.use(
      http.get(`${API}/admin/consistency`, () => {
        requests += 1;
        // Después de guardar, el reporte ya no tiene avisos.
        return HttpResponse.json(
          makeCvConsistency({ issues: issuesOf(0, requests === 1 ? 3 : 0, 0) }),
        );
      }),
      http.patch(`${API}/admin/experiences/:id`, () => HttpResponse.json(makeAdminExperience())),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/experiencias' });
    await screen.findByRole('heading', { name: 'Experiencias' });
    await waitFor(() => expect(reviewLink()).toHaveAccessibleName('Revisión, 3 avisos'));

    await user.click(await screen.findByRole('button', { name: 'Editar Globex' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(requests).toBe(2));
    await waitFor(() => expect(reviewLink()).toHaveAccessibleName('Revisión'));
    expect(screen.queryByTestId('review-badge')).toBeNull();
  });

  it('Menú móvil: el menú lateral muestra el mismo contador y el mismo nombre', async () => {
    serveReview(0, 3, 0);
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    await waitFor(() => expect(reviewLink()).toHaveAccessibleName('Revisión, 3 avisos'));

    await user.click(screen.getByRole('button', { name: 'Abrir menú' }));
    const dialog = await screen.findByRole('dialog');
    const link = within(dialog).getByRole('link', { name: /^Revisión/ });
    expect(link).toHaveAccessibleName('Revisión, 3 avisos');
    expect(within(link).getByTestId('review-badge')).toHaveTextContent('3');
  });
});
