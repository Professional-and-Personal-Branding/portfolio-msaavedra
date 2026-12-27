import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { resetAdminPreferences } from '@/test/admin-preferences';
import axe from 'axe-core';
import { makeCvConsistency, makeCvIssue } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers, anonymousHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => resetAdminPreferences());
afterEach(() => {
  server.resetHandlers();
  resetAdminPreferences();
  window.history.pushState({}, '', '/');
});
afterAll(() => server.close());

// improve-a11y-and-performance: salto al contenido y un <main> en cada pantalla del panel.
describe('Panel — saltar al contenido y landmarks', () => {
  it('el primer Tab enfoca «Saltar al contenido» y activarlo lleva el foco al <main>', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });

    await user.tab();
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveFocus();

    await user.keyboard('{Enter}');
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'contenido');
    expect(main).toHaveFocus();
  });

  it('el panel tiene exactamente un <main>', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });

  it('al cerrar un diálogo con Escape el foco vuelve al botón que lo abrió', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/experiencias' });
    const opener = await screen.findByRole('button', { name: /Nueva experiencia/ });

    await user.click(opener);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(opener).toHaveFocus();
  });

  it('/admin/login envuelve el formulario en un <main>', async () => {
    server.use(...anonymousHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin/login' });
    const main = await screen.findByRole('main');
    expect(main).toContainElement(screen.getByLabelText('Email'));
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });
});

// jsdom no calcula estilos: el contraste lo verifica `a11y:check` sobre la app real.
const axeOptions = { rules: { 'color-contrast': { enabled: false } } };

// add-curated-profile-health: el contador de Revisión tiene nombre accesible y no rompe axe.
// restyle-admin-shell-and-components: en modo expandido y en modo íconos, con cada variante del tema.
describe('Panel — contador de Revisión', () => {
  const issues = [
    ...[0, 1].map((i) =>
      makeCvIssue({ severity: 'error', entityId: `e${i}`, code: 'url.invalid' }),
    ),
    ...[0, 1, 2].map((i) => makeCvIssue({ severity: 'warning', entityId: `w${i}` })),
  ];
  const serveIssues = () =>
    server.use(
      http.get(`${API}/admin/consistency`, () => HttpResponse.json(makeCvConsistency({ issues }))),
      ...adminHandlers,
    );

  async function reviewLinkName(expected: string) {
    await screen.findAllByRole('navigation', { name: 'Secciones' });
    const [nav] = screen.getAllByRole('navigation', { name: 'Secciones' });
    await waitFor(() =>
      expect(within(nav!).getByRole('link', { name: /^Revisión/ })).toHaveAccessibleName(expected),
    );
  }

  it.each(['light', 'dark'] as const)(
    'Contador con nombre en modo expandido con admin-%s: axe sin violaciones y «Revisión, 2 errores y 3 avisos»',
    async (variant) => {
      document.cookie = `admin_theme=${variant}; Path=/admin`;
      serveIssues();
      renderWithProviders(<AppRouter />, { route: '/admin' });
      await screen.findByRole('heading', { name: 'Dashboard' });
      expect(document.querySelector('[data-theme]')).toHaveAttribute(
        'data-theme',
        `admin-${variant}`,
      );
      await reviewLinkName('Revisión, 2 errores y 3 avisos');

      const results = await axe.run(document.body, axeOptions);
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    },
  );

  it.each(['light', 'dark'] as const)(
    'Contador con nombre en modo íconos con admin-%s: axe sin violaciones y «Revisión, 2 errores y 3 avisos»',
    async (variant) => {
      document.cookie = `admin_theme=${variant}; Path=/admin`;
      document.cookie = 'admin_nav=icons; Path=/admin';
      serveIssues();
      renderWithProviders(<AppRouter />, { route: '/admin' });
      await screen.findByRole('heading', { name: 'Dashboard' });
      expect(screen.getByRole('button', { name: 'Expandir barra' })).toBeInTheDocument();
      await reviewLinkName('Revisión, 2 errores y 3 avisos');

      const results = await axe.run(document.body, axeOptions);
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    },
  );

  it('el login, con la cookie admin_theme=light, tampoco tiene violaciones y conserva su <main>', async () => {
    document.cookie = 'admin_theme=light; Path=/admin';
    server.use(...anonymousHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin/login' });
    await screen.findByRole('main');
    const results = await axe.run(document.body, axeOptions);
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
