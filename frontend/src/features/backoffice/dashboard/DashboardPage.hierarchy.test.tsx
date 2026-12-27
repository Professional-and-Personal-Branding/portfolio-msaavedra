import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { ANALYTICS } from '@/test/fixtures/admin';
import { makeApplication, makeSummary } from '@/test/fixtures/applications';
import { makeIntegrations, makeIntegrationStatus } from '@/test/fixtures/integrations';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { localToday } from '../applications/application-status';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// restyle-admin-shell-and-components (D6): jerarquía del Dashboard.
describe('DashboardPage — jerarquía', () => {
  const analytics = (total: number) => ({
    ...ANALYTICS,
    total,
    byShareLink: ANALYTICS.byShareLink.map((row, index) => ({
      ...row,
      views: [4, 2][index] ?? 0,
    })),
  });

  it('Orden de las secciones: Avisos, Para hacer hoy, indicadores, Por enlace, Por portal, la serie, Por perfil y Detalle', async () => {
    server.use(
      http.get(`${API}/admin/applications/summary`, () =>
        HttpResponse.json(makeSummary({ APPLIED: 2 })),
      ),
      http.get(`${API}/admin/applications`, () =>
        HttpResponse.json([makeApplication({ nextActionAt: localToday() })]),
      ),
      http.get(`${API}/admin/analytics/views`, () => HttpResponse.json(analytics(10))),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Por enlace' });
    await screen.findByRole('heading', { name: 'Para hacer hoy' });

    const main = screen.getByRole('main');
    const headings = within(main)
      .getAllByRole('heading')
      .map((heading) => heading.textContent);
    expect(headings).toEqual([
      'Dashboard',
      'Avisos',
      'Para hacer hoy',
      'Por enlace',
      'Por portal',
      'Visitas por día',
      'Por perfil',
      'Detalle',
      'Por origen',
      'Por idioma',
      'Por tipo',
    ]);
    // Los indicadores van entre «Para hacer hoy» y «Por enlace».
    const order = [
      screen.getByRole('region', { name: 'Avisos' }),
      screen.getByRole('region', { name: 'Para hacer hoy' }),
      screen.getByRole('region', { name: 'Totales' }),
      screen.getByRole('region', { name: 'Por enlace' }),
    ];
    for (let i = 1; i < order.length; i += 1) {
      expect(
        order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it('«Para hacer hoy» enlaza a la lista ya filtrada', async () => {
    server.use(
      http.get(`${API}/admin/applications`, () =>
        HttpResponse.json([makeApplication({ nextActionAt: localToday() })]),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });
    const strip = await screen.findByRole('region', { name: 'Para hacer hoy' });
    expect(within(strip).getByRole('link', { name: '1 para hoy' })).toHaveAttribute(
      'href',
      '/admin/postulaciones?seguimiento=hoy',
    );
  });

  it('Visitas atribuidas: con total 10 y enlaces de 4 y 2 muestra 6 y no hay un indicador «Idiomas»', async () => {
    server.use(
      http.get(`${API}/admin/analytics/views`, () => HttpResponse.json(analytics(10))),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });
    const totals = await screen.findByRole('region', { name: 'Totales' });

    const tile = within(totals).getByText('Visitas atribuidas').parentElement!;
    expect(within(tile).getByText('6')).toBeInTheDocument();
    expect(within(totals).getByText('10')).toBeInTheDocument();
    expect(within(totals).queryByText('Idiomas')).toBeNull();
  });

  it('Sin avisos ni pendientes: no se renderizan «Avisos» ni «Para hacer hoy»', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('region', { name: 'Totales' });

    expect(screen.queryByRole('region', { name: 'Avisos' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Avisos' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Para hacer hoy' })).toBeNull();
  });

  it('con un aviso de integraciones, «Avisos» lo agrupa', async () => {
    server.use(
      http.get(`${API}/admin/integrations`, () =>
        HttpResponse.json(makeIntegrations([makeIntegrationStatus({ stale: true })])),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });
    const avisos = await screen.findByRole('region', { name: 'Avisos' });
    expect(
      within(avisos).getByRole('region', { name: 'Aviso de integraciones' }),
    ).toBeInTheDocument();
  });

  it('Cómo se cuenta: el <details> trae la explicación y las líneas de cada tabla siguen visibles sin abrirlo', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('heading', { name: 'Detalle' });

    // Las líneas explicativas de las tablas están a la vista sin abrir nada.
    expect(screen.getByText(/De dónde llegó cada visita según el navegador/)).toBeVisible();
    expect(
      screen.getByText(
        /Solo las visitas de personas suman en el total y en las visitas de cada perfil/,
      ),
    ).toBeVisible();

    const summary = screen.getByText('¿Cómo se cuenta?');
    const details = summary.closest('details')!;
    expect(details).not.toHaveAttribute('open');
    await user.click(summary);
    expect(details).toHaveAttribute('open');
    for (const term of ['Personas', 'Tus visitas', 'Bots', 'Referrer', 'Portales']) {
      expect(within(details).getByText(term)).toBeVisible();
    }
  });

  it('Por perfil usa barras con la cifra como texto', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });
    const byProfile = await screen.findByRole('region', { name: 'Por perfil' });
    expect(within(byProfile).getAllByTestId('rank-bar')).toHaveLength(2);
    expect(within(byProfile).getAllByRole('listitem')[0]).toHaveTextContent('9');
  });
});

describe('DashboardPage — serie semanal', () => {
  it('Rango de 90 días: «Visitas por semana» con una barra «Semana del 2 nov» que suma las dos', async () => {
    server.use(
      http.get(`${API}/admin/analytics/views`, () =>
        HttpResponse.json({
          ...ANALYTICS,
          byDay: [
            { day: '2026-11-02', views: 1 },
            { day: '2026-11-04', views: 3 },
          ],
        }),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin?dias=90' });

    expect(await screen.findByRole('heading', { name: 'Visitas por semana' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Visitas por día' })).toBeNull();
    const bars = screen.getAllByRole('img', { name: /visitas?$/ });
    expect(bars).toHaveLength(1);
    expect(bars[0]).toHaveAccessibleName('Semana del 2 nov: 4 visitas');
  });

  it('Con 30 días sigue siendo diaria', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });
    expect(await screen.findByRole('heading', { name: 'Visitas por día' })).toBeInTheDocument();
  });
});
