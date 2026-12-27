import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { ANALYTICS, EMPTY_ANALYTICS, makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { makeSummary } from '@/test/fixtures/applications';
import { makeIntegrations, makeIntegrationStatus } from '@/test/fixtures/integrations';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { renderWithRouter } from '@/test/render-with-router';
import { findPageAlert } from '@/test/page-alert';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('DashboardPage — perfiles archivados', () => {
  // add-curated-profile-lifecycle, D8: archivar conserva las visitas y el perfil
  // sigue en la tabla, marcado; su link público ya no resuelve.
  it('un perfil archivado con visitas sigue en la tabla, marcado y sin link público', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json([makeAdminCuratedProfile({ archivedAt: '2026-10-01T00:00:00.000Z' })]),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const byProfile = await screen.findByRole('region', { name: 'Por perfil' });
    const fila = (await within(byProfile).findByText('acme-backend')).closest('li') as HTMLElement;
    // La marca llega con la lista de perfiles, que puede resolver después de la analítica.
    expect(await within(fila).findByText('archivado')).toBeInTheDocument();
    expect(within(fila).queryByRole('link', { name: 'ver' })).toBeNull();
    expect(within(fila).getByText('3')).toBeInTheDocument();
  });
});

describe('DashboardPage', () => {
  it('muestra totales, perfiles ordenados por visitas, idiomas y la serie diaria', async () => {
    server.use(...adminHandlers);

    renderWithProviders(<AppRouter />, { route: '/admin' });

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();

    const totals = await screen.findByRole('region', { name: 'Totales' });
    expect(within(totals).getByText(String(ANALYTICS.total))).toBeInTheDocument();

    const byProfile = screen.getByRole('region', { name: 'Por perfil' });
    const rows = within(byProfile)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    // `all` tiene 9 visitas y va antes que `acme-backend`, que tiene 3
    expect(rows[0]).toMatch(/^all/);
    expect(rows[1]).toMatch(/^acme-backend/);
    // el perfil que existe en el listado enlaza a su ficha
    expect(within(byProfile).getByRole('link', { name: 'acme-backend' })).toHaveAttribute(
      'href',
      '/admin/perfiles/cp-1',
    );

    const byLocale = screen.getByRole('region', { name: 'Por idioma' });
    expect(within(byLocale).getByText('es')).toBeInTheDocument();
    expect(within(byLocale).getByText('8')).toBeInTheDocument();

    // Cada barra expone su fecha y su cantidad como texto accesible.
    expect(screen.getByRole('img', { name: '7 sept: 5 visitas' })).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /visitas?$/ })).toHaveLength(3);
  });

  it('las barras diarias son proporcionales al máximo y tienen un contenedor de alto definido', async () => {
    server.use(...adminHandlers);

    renderWithProviders(<AppRouter />, { route: '/admin' });

    // byDay del fixture: 1, 5 y 2 visitas → máximo 5.
    const max = await screen.findByRole('img', { name: '7 sept: 5 visitas' });
    const mid = screen.getByRole('img', { name: '8 sept: 2 visitas' });
    const min = screen.getByRole('img', { name: '6 sept: 1 visita' });
    expect(max.style.height).toBe('100%');
    expect(mid.style.height).toBe('40%');
    expect(min.style.height).toBe('20%');

    // El % solo resuelve si el contenedor tiene alto: pista con flex-1 dentro de un <li> h-full.
    const track = max.parentElement as HTMLElement;
    expect(track).toHaveAttribute('data-testid', 'day-bar-track');
    expect(track).toHaveClass('flex-1');
    expect(track.parentElement).toHaveClass('h-full');
  });

  it('cambiar el rango pide de nuevo la API con from y to', async () => {
    const urls: string[] = [];
    server.use(
      http.get(`${API}/admin/analytics/views`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(ANALYTICS);
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('region', { name: 'Totales' });
    expect(urls[0]).toMatch(/from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}/);

    await user.click(screen.getByRole('combobox', { name: 'Rango de fechas' }));
    await user.click(await screen.findByRole('option', { name: 'Últimos 7 días' }));

    await screen.findByRole('region', { name: 'Totales' });
    expect(urls.length).toBeGreaterThan(1);
    const [, second] = urls;
    const from = new URL(second!).searchParams.get('from');
    const to = new URL(second!).searchParams.get('to');
    const days = (Date.parse(`${to!}T00:00:00Z`) - Date.parse(`${from!}T00:00:00Z`)) / 86_400_000;
    expect(days).toBe(6); // rango cerrado de 7 días
  });

  it('sin visitas muestra un estado vacío', async () => {
    server.use(
      http.get(`${API}/admin/analytics/views`, () => HttpResponse.json(EMPTY_ANALYTICS)),
      ...adminHandlers,
    );

    renderWithProviders(<AppRouter />, { route: '/admin' });

    expect(await screen.findByText('Todavía no hay visitas')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Por perfil' })).not.toBeInTheDocument();
    // Tampoco una tabla de orígenes con ceros.
    expect(screen.queryByRole('region', { name: 'Por origen' })).not.toBeInTheDocument();
    // Ni una tabla por tipo con los tres en cero.
    expect(screen.queryByRole('region', { name: 'Por tipo' })).not.toBeInTheDocument();
  });

  // classify-profile-views, D8.
  describe('tabla por tipo', () => {
    it('lista Personas, Tus visitas y Bots, en ese orden y con la línea explicativa', async () => {
      server.use(...adminHandlers);

      renderWithProviders(<AppRouter />, { route: '/admin' });

      const byKind = await screen.findByRole('region', { name: 'Por tipo' });
      const rows = within(byKind)
        .getAllByRole('listitem')
        .map((item) => item.textContent);
      expect(rows).toEqual(['Personas12', 'Tus visitas3', 'Bots5']);
      expect(
        within(byKind).getByText(/Solo las visitas de personas suman en el total/),
      ).toBeInTheDocument();
    });

    it('solo visitas propias o de bots: estado vacío y, debajo, la tabla por tipo', async () => {
      server.use(
        http.get(`${API}/admin/analytics/views`, () =>
          HttpResponse.json({
            ...EMPTY_ANALYTICS,
            byKind: [
              { kind: 'HUMAN', views: 0 },
              { kind: 'OWNER', views: 3 },
              { kind: 'BOT', views: 2 },
            ],
          }),
        ),
        ...adminHandlers,
      );

      renderWithProviders(<AppRouter />, { route: '/admin' });

      expect(await screen.findByText('Todavía no hay visitas')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Por perfil' })).not.toBeInTheDocument();
      const byKind = await screen.findByRole('region', { name: 'Por tipo' });
      expect(
        within(byKind)
          .getAllByRole('listitem')
          .map((item) => item.textContent),
      ).toEqual(['Personas0', 'Tus visitas3', 'Bots2']);
    });

    it('el rango se aplica: la petición con el rango nuevo recalcula la tabla por tipo', async () => {
      const requests: string[] = [];
      server.use(
        http.get(`${API}/admin/analytics/views`, ({ request }) => {
          requests.push(request.url);
          const sevenDays = requests.length > 1;
          return HttpResponse.json({
            ...ANALYTICS,
            byKind: [
              { kind: 'HUMAN', views: sevenDays ? 4 : 12 },
              { kind: 'OWNER', views: sevenDays ? 1 : 3 },
              { kind: 'BOT', views: sevenDays ? 0 : 5 },
            ],
          });
        }),
        ...adminHandlers,
      );
      const user = userEvent.setup();

      renderWithProviders(<AppRouter />, { route: '/admin' });
      await screen.findByRole('region', { name: 'Por tipo' });

      await user.click(screen.getByRole('combobox', { name: 'Rango de fechas' }));
      await user.click(await screen.findByRole('option', { name: 'Últimos 7 días' }));

      await waitFor(() => {
        const byKind = screen.getByRole('region', { name: 'Por tipo' });
        expect(
          within(byKind)
            .getAllByRole('listitem')
            .map((item) => item.textContent),
        ).toEqual(['Personas4', 'Tus visitas1', 'Bots0']);
      });
      expect(requests.length).toBeGreaterThan(1);
    });
  });

  it('la tabla por origen lista los orígenes de mayor a menor', async () => {
    server.use(
      http.get(`${API}/admin/analytics/views`, () =>
        HttpResponse.json({
          ...ANALYTICS,
          byReferrer: [
            { referrer: 'linkedin.com', views: 5 },
            { referrer: 'directo', views: 7 },
          ],
        }),
      ),
      ...adminHandlers,
    );

    renderWithProviders(<AppRouter />, { route: '/admin' });

    const byReferrer = await screen.findByRole('region', { name: 'Por origen' });
    const rows = within(byReferrer)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(rows).toEqual(['directo7', 'linkedin.com5']);
  });

  it('un error de la API ofrece reintentar', async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/admin/analytics/views`, () => {
        calls += 1;
        return calls === 1 ? HttpResponse.error() : HttpResponse.json(ANALYTICS);
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    renderWithProviders(<AppRouter />, { route: '/admin' });

    const alert = await findPageAlert({ timeout: 3000 });
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('region', { name: 'Totales' })).toBeInTheDocument();
  });

  it('las barras por día van en una región con nombre y enfocable (se desplazan en móvil)', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const scrollable = await screen.findByRole('region', { name: 'Visitas por día' });
    expect(scrollable).toHaveAttribute('tabindex', '0');
    expect(scrollable).toHaveClass('overflow-x-auto');
    const items = within(scrollable).getAllByRole('listitem');
    expect(items.length).toBe(ANALYTICS.byDay.length);
  });
});

// add-share-links: tablas Por enlace y Por portal (D9), con «Sin enlace» y «Sin portal» como resto.
describe('DashboardPage — enlaces de seguimiento y portales', () => {
  const attributed = (over: Partial<typeof ANALYTICS> = {}) =>
    http.get(`${API}/admin/analytics/views`, () => HttpResponse.json({ ...ANALYTICS, ...over }));

  const rowsOf = (region: HTMLElement) =>
    within(region)
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.textContent);

  it('Por enlace: Acme 4, Globex 2 (revocado) y «Sin enlace» 4, en ese orden', async () => {
    server.use(
      attributed({
        total: 10,
        byShareLink: [
          {
            shareLinkId: 'a',
            code: 'k7m2q9xw4t',
            label: 'Acme',
            slug: 'acme-backend',
            portal: 'linkedin',
            revoked: false,
            views: 4,
          },
          {
            shareLinkId: 'g',
            code: 'n3p5r7s9v1',
            label: 'Globex',
            slug: 'all',
            portal: null,
            revoked: true,
            views: 2,
          },
        ],
      }),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const region = await screen.findByRole('region', { name: 'Por enlace' });
    expect(rowsOf(region)).toEqual([
      'Acmeacme-backendlinkedin4',
      'Globexrevocadoall—2',
      'Sin enlace4',
    ]);
    expect(within(region).getByText('revocado')).toBeInTheDocument();
  });

  it('Por enlace sin enlaces: estado vacío que manda a la pestaña Publicación', async () => {
    server.use(attributed({ byShareLink: [] }), ...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const region = await screen.findByRole('region', { name: 'Por enlace' });
    expect(region).toHaveTextContent('Publicación');
    expect(within(region).queryByRole('table')).toBeNull();
  });

  it('Por portal: linkedin 5, indeed 3 y «Sin portal» 2', async () => {
    server.use(
      attributed({
        total: 10,
        bySource: [
          { source: 'linkedin', views: 5 },
          { source: 'indeed', views: 3 },
        ],
      }),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const region = await screen.findByRole('region', { name: 'Por portal' });
    expect(rowsOf(region)).toEqual(['linkedin5', 'indeed3', 'Sin portal2']);
    expect(region).toHaveTextContent('no depende del referrer');
  });

  it('Por portal sin portales: estado vacío y no una tabla con ceros', async () => {
    server.use(attributed({ bySource: [] }), ...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const region = await screen.findByRole('region', { name: 'Por portal' });
    expect(within(region).queryByRole('table')).toBeNull();
    expect(region).toHaveTextContent('Todavía ninguna visita trae un portal');
  });

  // polish-pre-deploy-cleanup (D7): el contenedor que desplaza la tabla es alcanzable con teclado.
  it('con filas, las tablas Por enlace y Por portal van en una región con nombre y enfocable', async () => {
    server.use(
      attributed({
        byShareLink: [
          {
            shareLinkId: 'a',
            code: 'k7m2q9xw4t',
            label: 'Acme',
            slug: 'acme-backend',
            portal: 'linkedin',
            revoked: false,
            views: 4,
          },
        ],
        bySource: [{ source: 'linkedin', views: 5 }],
      }),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const porEnlace = await screen.findByRole('region', { name: 'Visitas por enlace' });
    const porPortal = await screen.findByRole('region', { name: 'Visitas por portal' });
    for (const region of [porEnlace, porPortal]) {
      expect(region).toHaveAttribute('tabindex', '0');
      expect(region).toHaveClass('overflow-x-auto');
      expect(within(region).getByRole('table')).toBeInTheDocument();
    }
  });

  // relook-components (D6): caption, encabezado fijo y rótulos de celda para la versión apilada.
  it('las tablas tienen nombre propio, encabezado fijo y rótulo en cada celda', async () => {
    server.use(
      attributed({
        total: 10,
        byShareLink: [
          {
            shareLinkId: 'a',
            code: 'k7m2q9xw4t',
            label: 'Acme',
            slug: 'acme-backend',
            portal: 'linkedin',
            revoked: false,
            views: 4,
          },
        ],
        bySource: [{ source: 'linkedin', views: 5 }],
      }),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const porEnlace = await screen.findByRole('table', { name: 'Visitas por enlace' });
    expect(porEnlace.closest('[data-slot="table-container"]')).toHaveStyle({
      maxBlockSize: '24rem',
    });
    const celdas = within(porEnlace).getAllByRole('cell');
    expect(celdas.slice(0, 4).map((td) => td.getAttribute('data-label'))).toEqual([
      'Enlace',
      'Perfil',
      'Portal',
      'Visitas',
    ]);
    const porPortal = await screen.findByRole('table', { name: 'Visitas por portal' });
    expect(
      within(porPortal)
        .getAllByRole('cell')
        .map((td) => td.getAttribute('data-label')),
    ).toEqual(['Portal', 'Visitas', 'Portal', 'Visitas']);
  });

  it('con las listas vacías no hay regiones de tabla desplazable', async () => {
    server.use(attributed({ byShareLink: [], bySource: [] }), ...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });

    await screen.findByRole('region', { name: 'Por enlace' });
    expect(screen.queryByRole('region', { name: 'Visitas por enlace' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Visitas por portal' })).toBeNull();
  });

  it('Por origen aclara que casi siempre da «directo» y manda a las tablas nuevas', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const region = await screen.findByRole('region', { name: 'Por origen' });
    expect(region).toHaveTextContent('casi siempre da «directo»');
  });

  it('cambiar el rango recalcula las tablas de enlaces y portales', async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/admin/analytics/views`, () => {
        calls += 1;
        return HttpResponse.json({
          ...ANALYTICS,
          total: 10,
          bySource: [{ source: calls === 1 ? 'linkedin' : 'indeed', views: 7 }],
        });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin' });
    const first = await screen.findByRole('region', { name: 'Por portal' });
    expect(rowsOf(first)).toEqual(['linkedin7', 'Sin portal3']);

    await user.click(screen.getByRole('combobox', { name: 'Rango de fechas' }));
    await user.click(await screen.findByRole('option', { name: 'Últimos 7 días' }));

    await waitFor(() =>
      expect(rowsOf(screen.getByRole('region', { name: 'Por portal' }))).toEqual([
        'indeed7',
        'Sin portal3',
      ]),
    );
  });
});

describe('DashboardPage — franja de postulaciones (D12)', () => {
  it('con 2 postuladas y 1 con oferta muestra la línea y enlaza a la pantalla', async () => {
    server.use(
      http.get(`${API}/admin/applications/summary`, () =>
        HttpResponse.json(makeSummary({ APPLIED: 2, OFFER: 1, REJECTED: 4 })),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const strip = await screen.findByRole('region', {
      name: 'Resumen de postulaciones, estado actual',
    });
    expect(strip).toHaveTextContent('Postulaciones activas: 3 · 2 postuladas · 1 con oferta');
    expect(within(strip).getByRole('link', { name: 'Ver postulaciones' })).toHaveAttribute(
      'href',
      '/admin/postulaciones',
    );
  });

  it('con todos los estados activos usa el texto completo, omitiendo los ceros', async () => {
    server.use(
      http.get(`${API}/admin/applications/summary`, () =>
        HttpResponse.json(makeSummary({ DRAFT: 1, APPLIED: 2, INTERVIEWING: 1, OFFER: 1 })),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });

    expect(
      await screen.findByText(
        'Postulaciones activas: 5 · 1 por postular · 2 postuladas · 1 en entrevistas · 1 con oferta',
      ),
    ).toBeInTheDocument();
  });

  it('sin activas dice «Sin postulaciones activas» y mantiene el enlace', async () => {
    server.use(...adminHandlers);
    renderWithProviders(<AppRouter />, { route: '/admin' });

    const strip = await screen.findByRole('region', {
      name: 'Resumen de postulaciones, estado actual',
    });
    expect(strip).toHaveTextContent('Sin postulaciones activas');
    expect(within(strip).getByRole('link', { name: 'Ver postulaciones' })).toBeInTheDocument();
  });

  it('cambiar el rango no vuelve a pedir el resumen', async () => {
    let summaryCalls = 0;
    server.use(
      http.get(`${API}/admin/applications/summary`, () => {
        summaryCalls += 1;
        return HttpResponse.json(makeSummary({ APPLIED: 1 }));
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByText('Postulaciones activas: 1 · 1 postulada');
    expect(summaryCalls).toBe(1);

    await user.click(screen.getByRole('combobox', { name: 'Rango de fechas' }));
    await user.click(await screen.findByRole('option', { name: 'Últimos 7 días' }));
    await screen.findByRole('region', { name: 'Totales' });

    expect(summaryCalls).toBe(1);
    expect(screen.getByText('Postulaciones activas: 1 · 1 postulada')).toBeInTheDocument();
  });

  it('un resumen 500 con visitas 200: sin franja y con las visitas', async () => {
    server.use(
      http.get(`${API}/admin/applications/summary`, () =>
        HttpResponse.json({ statusCode: 500, message: 'Error interno' }, { status: 500 }),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });

    expect(await screen.findByRole('region', { name: 'Totales' })).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Resumen de postulaciones, estado actual' }),
    ).toBeNull();
    expect(screen.queryByText(/Sin postulaciones activas/)).toBeNull();
  });
});

// add-integrations-foundation (D25): aviso del Dashboard hacia la pantalla Integraciones.
describe('DashboardPage — aviso de integraciones', () => {
  const dashboardWith = async (overview: ReturnType<typeof makeIntegrations>) => {
    server.use(
      http.get(`${API}/admin/integrations`, () => HttpResponse.json(overview)),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });
    await screen.findByRole('region', { name: 'Totales' });
  };

  it('con una sincronización atrasada avisa y enlaza a /admin/integraciones', async () => {
    await dashboardWith(makeIntegrations([makeIntegrationStatus({ stale: true })]));
    const notice = await screen.findByRole('region', { name: 'Aviso de integraciones' });
    expect(
      within(notice).getByText('Hay integraciones que requieren atención'),
    ).toBeInTheDocument();
    expect(within(notice).getByRole('link', { name: 'Ver integraciones' })).toHaveAttribute(
      'href',
      '/admin/integraciones',
    );
  });

  it('con un trabajo muerto también avisa', async () => {
    await dashboardWith(
      makeIntegrations([
        makeIntegrationStatus({ jobs: { pending: 0, running: 0, failed: 0, dead: 1 } }),
      ]),
    );
    expect(
      await screen.findByRole('region', { name: 'Aviso de integraciones' }),
    ).toBeInTheDocument();
  });

  it('sin atrasos ni trabajos muertos no muestra nada', async () => {
    await dashboardWith(makeIntegrations([makeIntegrationStatus()]));
    // Dejo que la consulta del aviso termine antes de afirmar que no hay aviso.
    await waitFor(() =>
      expect(screen.queryByText('Hay integraciones que requieren atención')).toBeNull(),
    );
    expect(screen.queryByRole('region', { name: 'Aviso de integraciones' })).toBeNull();
  });

  it('sin proveedores no muestra nada', async () => {
    await dashboardWith(makeIntegrations([]));
    expect(screen.queryByRole('region', { name: 'Aviso de integraciones' })).toBeNull();
  });

  it('si la consulta falla, el resto del Dashboard sigue sin aviso', async () => {
    server.use(
      http.get(`${API}/admin/integrations`, () =>
        HttpResponse.json({ statusCode: 500, message: 'x' }, { status: 500 }),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin' });
    expect(await screen.findByRole('region', { name: 'Totales' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Aviso de integraciones' })).toBeNull();
  });
});

// fix-admin-quick-frictions (D7): el rango vive en la URL.
describe('DashboardPage — ?dias=', () => {
  const rangeOf = (url: string) => {
    const params = new URL(url).searchParams;
    return (
      (Date.parse(`${params.get('to')!}T00:00:00Z`) -
        Date.parse(`${params.get('from')!}T00:00:00Z`)) /
        86_400_000 +
      1
    );
  };

  it('montar con ?dias=90 pide ese rango y elegir 7 escribe la URL con replace', async () => {
    const urls: string[] = [];
    server.use(
      http.get(`${API}/admin/analytics/views`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(ANALYTICS);
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin?dias=90');

    await screen.findByRole('region', { name: 'Totales' });
    expect(rangeOf(urls[0]!)).toBe(90);
    expect(screen.getByRole('combobox', { name: 'Rango de fechas' })).toHaveTextContent(
      'Últimos 90 días',
    );

    await user.click(screen.getByRole('combobox', { name: 'Rango de fechas' }));
    await user.click(await screen.findByRole('option', { name: 'Últimos 7 días' }));
    await waitFor(() => expect(router.state.location.search).toBe('?dias=7'));
    expect(router.state.historyAction).toBe('REPLACE');
    await waitFor(() => expect(rangeOf(urls.at(-1)!)).toBe(7));
  });

  it('un valor desconocido cae a 30 días sin reescribir la URL', async () => {
    const urls: string[] = [];
    server.use(
      http.get(`${API}/admin/analytics/views`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(ANALYTICS);
      }),
      ...adminHandlers,
    );
    const router = renderWithRouter(<AppRouter />, '/admin?dias=15');

    await screen.findByRole('region', { name: 'Totales' });
    expect(rangeOf(urls[0]!)).toBe(30);
    expect(router.state.location.search).toBe('?dias=15');
  });
});
