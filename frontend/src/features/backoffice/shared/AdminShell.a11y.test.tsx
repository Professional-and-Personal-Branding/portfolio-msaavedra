import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import axe from 'axe-core';
import { makeCvConsistency, makeCvIssue } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers, anonymousHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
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

// add-curated-profile-health: el contador de Revisión tiene nombre accesible y no rompe axe.
describe('Panel — contador de Revisión', () => {
  it('Contador con nombre: con 2 errores y 3 avisos axe no informa violaciones y el enlace se llama «Revisión, 2 errores y 3 avisos»', async () => {
    const issues = [
      ...[0, 1].map((i) =>
        makeCvIssue({ severity: 'error', entityId: `e${i}`, code: 'url.invalid' }),
      ),
      ...[0, 1, 2].map((i) => makeCvIssue({ severity: 'warning', entityId: `w${i}` })),
    ];
    server.use(
      http.get(`${API}/admin/consistency`, () => HttpResponse.json(makeCvConsistency({ issues }))),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Dashboard' });
    const [nav] = screen.getAllByRole('navigation', { name: 'Secciones' });
    await waitFor(() =>
      expect(within(nav!).getByRole('link', { name: /^Revisión/ })).toHaveAccessibleName(
        'Revisión, 2 errores y 3 avisos',
      ),
    );
    // jsdom no calcula estilos: el contraste lo verifica `a11y:check` sobre la app real.
    const results = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
