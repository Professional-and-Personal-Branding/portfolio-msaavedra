import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { adminCookie, resetAdminPreferences } from '@/test/admin-preferences';
import { makeCvConsistency, makeCvIssue } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => {
  resetAdminPreferences();
  server.use(...adminHandlers);
});
afterEach(() => {
  server.resetHandlers();
  resetAdminPreferences();
  window.history.pushState({}, '', '/');
});
afterAll(() => server.close());

const GROUPS = {
  Contenido: ['Portada', 'Experiencias', 'Skills', 'Formación', 'Proyectos'],
  Distribución: ['Perfiles curados', 'Postulaciones'],
  Calidad: ['Revisión'],
  Sistema: ['Cuenta'],
} as const;

/**
 * jsdom no calcula layout: el desborde horizontal y el tamaño táctil se miden en el navegador
 * (`a11y:check`). Acá se fija la estructura que el diseño exige, por rol.
 */
describe('AdminLayout — barra lateral (restyle-admin-shell-and-components, D3)', () => {
  async function renderPanel(route = '/admin') {
    renderWithProviders(<AppRouter />, { route });
    // La barra lateral es la primera navegación del documento; el menú móvil solo existe abierto.
    return (await screen.findAllByRole('navigation', { name: 'Secciones' }))[0]!;
  }

  it('Grupos: Contenido, Distribución, Calidad y Sistema con sus enlaces; diez en total, ninguno a Integraciones', async () => {
    server.use(
      http.get(`${API}/admin/consistency`, () =>
        HttpResponse.json(makeCvConsistency({ issues: [] })),
      ),
    );
    const nav = await renderPanel();

    const groupHeadings = within(nav)
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);
    expect(groupHeadings).toEqual(Object.keys(GROUPS));
    // Cada encabezado encabeza su lista: se comprueba el orden de los enlaces dentro de cada una.
    const lists = within(nav).getAllByRole('list');
    expect(lists).toHaveLength(5);
    expect(
      lists.slice(1).map((list) =>
        within(list)
          .getAllByRole('link')
          .map((l) => l.textContent),
      ),
    ).toEqual(Object.values(GROUPS).map((items) => [...items]));
    expect(within(lists[0]!).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      '/admin',
    );
    expect(within(nav).getAllByRole('link')).toHaveLength(10);
    expect(within(nav).queryByRole('link', { name: /Integraciones/ })).toBeNull();
    expect(within(nav).getByRole('link', { name: 'Cuenta' })).toHaveAttribute(
      'href',
      '/admin/cuenta',
    );
  });

  it('El activo lleva aria-current="page" y la barra de 3 px; los demás no', async () => {
    const nav = await renderPanel('/admin/postulaciones');
    const active = within(nav).getByRole('link', { name: 'Postulaciones' });
    expect(active).toHaveAttribute('aria-current', 'page');
    expect(active).toHaveClass('border-l-[3px]', 'border-l-brand-ink', 'font-semibold');
    for (const other of within(nav)
      .getAllByRole('link')
      .filter((link) => link !== active)) {
      expect(other).not.toHaveAttribute('aria-current');
      expect(other).toHaveClass('border-l-[3px]', 'border-l-transparent');
    }
  });

  it('Dashboard solo está activo en /admin y no en las rutas hijas', async () => {
    const nav = await renderPanel('/admin/skills');
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(within(nav).getByRole('link', { name: 'Skills' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('Menú en el teléfono: «Abrir menú» muestra el mismo árbol', async () => {
    server.use(
      http.get(`${API}/admin/consistency`, () =>
        HttpResponse.json(makeCvConsistency({ issues: [] })),
      ),
    );
    const user = userEvent.setup();
    const sidebar = await renderPanel();
    // Con el menú abierto la barra queda inaccesible (Radix): se toma antes su lista de enlaces.
    const sidebarLinks = within(sidebar)
      .getAllByRole('link')
      .map((link) => link.textContent);
    await user.click(screen.getByRole('button', { name: 'Abrir menú' }));

    const dialog = await screen.findByRole('dialog');
    const menu = within(dialog).getByRole('navigation', { name: 'Secciones' });
    expect(menu).not.toBe(sidebar);
    expect(
      within(menu)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(sidebarLinks);
    expect(
      within(menu)
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(Object.keys(GROUPS));

    // Elegir una sección cierra el menú.
    await user.click(within(menu).getByRole('link', { name: 'Skills' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('El botón del menú solo existe por debajo de lg y la barra desde lg', async () => {
    const sidebar = await renderPanel();
    expect(screen.getByRole('button', { name: 'Abrir menú' })).toHaveClass('lg:hidden');
    const aside = sidebar.closest('aside')!;
    expect(aside).toHaveClass('hidden', 'lg:flex');
  });

  it('Un solo ancho de contenido: el encabezado y el contenido comparten max-w-6xl', async () => {
    await renderPanel();
    const header = screen.getByRole('button', { name: 'Abrir menú' }).closest('header')!;
    expect(header.firstElementChild).toHaveClass('max-w-6xl');
    expect(screen.getByRole('main')).toHaveClass('max-w-6xl');
  });

  it('Contraer: cambia aria-expanded, deja el nombre de cada enlace y se recuerda en la cookie admin_nav', async () => {
    const user = userEvent.setup();
    const nav = await renderPanel();
    const toggle = screen.getByRole('button', { name: 'Contraer barra' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await user.click(toggle);
    const expand = screen.getByRole('button', { name: 'Expandir barra' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    expect(adminCookie('admin_nav')).toBe('icons');
    // En modo íconos el texto se oculta a la vista pero cada enlace conserva su nombre.
    for (const name of ['Dashboard', 'Portada', 'Postulaciones', 'Cuenta']) {
      const link = within(nav).getByRole('link', { name });
      expect(link).toHaveAccessibleName(name);
      expect(link.querySelector('.sr-only')).not.toBeNull();
    }
  });

  it('Contraer y recargar: la barra sigue en modo íconos y el botón dice «Expandir barra»', async () => {
    document.cookie = 'admin_nav=icons; Path=/admin';
    await renderPanel();
    const expand = screen.getByRole('button', { name: 'Expandir barra' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    await userEvent.setup().click(expand);
    expect(screen.getByRole('button', { name: 'Contraer barra' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    // Expandir borra la cookie.
    expect(adminCookie('admin_nav')).toBeNull();
  });

  it('Nombre en modo íconos: Revisión con 2 errores se llama «Revisión, 2 errores» y muestra un tooltip', async () => {
    document.cookie = 'admin_nav=icons; Path=/admin';
    server.use(
      http.get(`${API}/admin/consistency`, () =>
        HttpResponse.json(
          makeCvConsistency({
            issues: [0, 1].map((i) =>
              makeCvIssue({ severity: 'error', entityId: `e${i}`, code: 'url.invalid' }),
            ),
          }),
        ),
      ),
    );
    const user = userEvent.setup();
    const nav = await renderPanel();
    const link = await waitFor(() => {
      const found = within(nav).getByRole('link', { name: /^Revisión/ });
      expect(found).toHaveAccessibleName('Revisión, 2 errores');
      return found;
    });

    await user.tab();
    link.focus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Revisión');
  });

  it('las acciones del encabezado conservan su nombre accesible', async () => {
    await renderPanel();
    const header = screen.getByRole('button', { name: 'Abrir menú' }).closest('header')!;
    const portfolio = within(header).getByRole('link', { name: 'Ver portafolio' });
    const account = within(header).getByRole('button', { name: 'Cuenta' });

    for (const action of [portfolio, account]) {
      expect(action).toHaveAttribute('title', action.getAttribute('aria-label'));
      expect(action.querySelector('span')).toHaveClass('hidden', 'sm:inline');
    }
    // D9: el nombre vive en el menú Cuenta; ya no hay un span oculto ni un botón suelto.
    expect(within(header).queryByTestId('admin-name')).toBeNull();
    expect(within(header).queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });
});
