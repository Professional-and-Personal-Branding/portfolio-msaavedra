import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { ANALYTICS, EMPTY_ANALYTICS, makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithRouter } from '@/test/render-with-router';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// add-dashboard-profile-filter (D6 y D7): selector Perfil, franja, «Solo este» y comparación.
const PROFILES = [
  makeAdminCuratedProfile(),
  makeAdminCuratedProfile({ id: 'cp-all', slug: 'all' }),
  makeAdminCuratedProfile({
    id: 'cp-old',
    slug: 'viejo',
    archivedAt: '2026-10-01T00:00:00.000Z',
  }),
];

const profilesHandler = http.get(`${API}/admin/curated-profiles`, () =>
  HttpResponse.json(PROFILES),
);

/** Responde el agregado y registra cada petición (su URL completa). */
function analyticsApi(
  respond: (profileId: string | null) => Parameters<typeof HttpResponse.json>[0] | Response = () =>
    ANALYTICS,
) {
  const urls: string[] = [];
  server.use(
    http.get(`${API}/admin/analytics/views`, ({ request }) => {
      urls.push(request.url);
      const result = respond(new URL(request.url).searchParams.get('profileId'));
      return result instanceof Response ? result : HttpResponse.json(result);
    }),
    profilesHandler,
    ...adminHandlers,
  );
  return urls;
}

const param = (url: string, name: string) => new URL(url).searchParams.get(name);
const selector = () => screen.getByRole('combobox', { name: 'Perfil' });

describe('DashboardPage — filtro por perfil', () => {
  it('elegir un perfil escribe ?perfil= con replace, conserva ?dias= y pide la API con profileId', async () => {
    const urls = analyticsApi();
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin?dias=90');
    await screen.findByRole('region', { name: 'Totales' });
    await waitFor(() => expect(selector()).toBeEnabled());

    await user.click(selector());
    await user.click(await screen.findByRole('option', { name: 'acme-backend' }));

    await waitFor(() => expect(router.state.location.search).toBe('?dias=90&perfil=cp-1'));
    expect(router.state.historyAction).toBe('REPLACE');
    await waitFor(() => expect(param(urls.at(-1)!, 'profileId')).toBe('cp-1'));
    const last = new URL(urls.at(-1)!).searchParams;
    expect(
      (Date.parse(`${last.get('to')!}T00:00:00Z`) - Date.parse(`${last.get('from')!}T00:00:00Z`)) /
        86_400_000 +
        1,
    ).toBe(90);
    expect(await screen.findByText(/Mostrando solo/)).toHaveTextContent(
      'Mostrando solo acme-backend',
    );
  });

  it('las opciones: «Todos los perfiles», los activos por slug y los archivados al final, marcados', async () => {
    analyticsApi();
    const user = userEvent.setup();
    renderWithRouter(<AppRouter />, '/admin');
    await screen.findByRole('region', { name: 'Totales' });
    await waitFor(() => expect(selector()).toBeEnabled());

    await user.click(selector());
    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'Todos los perfiles',
      'acme-backend',
      'all',
      'viejo (archivado)',
    ]);
  });

  it('Solo este lleva a ?perfil= conservando ?dias= y el selector muestra el perfil', async () => {
    analyticsApi();
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin?dias=7');

    const byProfile = await screen.findByRole('region', { name: 'Por perfil' });
    await user.click(within(byProfile).getByRole('link', { name: 'Ver solo all' }));

    await waitFor(() => expect(router.state.location.search).toBe('?dias=7&perfil=cp-all'));
    await waitFor(() => expect(selector()).toHaveTextContent('all'));
  });

  it('Quitar filtro borra ?perfil=, vuelve «Todos los perfiles» y la sección Por perfil', async () => {
    analyticsApi();
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin?perfil=cp-1&dias=7');

    await user.click(await screen.findByRole('button', { name: 'Quitar filtro' }));

    await waitFor(() => expect(router.state.location.search).toBe('?dias=7'));
    expect(await screen.findByRole('region', { name: 'Por perfil' })).toBeInTheDocument();
    expect(selector()).toHaveTextContent('Todos los perfiles');
  });

  it('recargar con ?perfil=&dias=7 pide la API una sola vez, con ese profileId y el rango de 7 días', async () => {
    const urls = analyticsApi();
    renderWithRouter(<AppRouter />, '/admin?perfil=cp-1&dias=7');

    await screen.findByText(/Mostrando solo/);
    await screen.findByRole('region', { name: 'Totales' });
    expect(urls).toHaveLength(1);
    expect(param(urls[0]!, 'profileId')).toBe('cp-1');
    const days =
      (Date.parse(`${param(urls[0]!, 'to')!}T00:00:00Z`) -
        Date.parse(`${param(urls[0]!, 'from')!}T00:00:00Z`)) /
        86_400_000 +
      1;
    expect(days).toBe(7);
  });

  it('un id desconocido muestra «Todos los perfiles», pide sin profileId y no reescribe la URL', async () => {
    const urls = analyticsApi();
    const router = renderWithRouter(<AppRouter />, '/admin?perfil=no-existe');

    await screen.findByRole('region', { name: 'Totales' });
    await waitFor(() => expect(selector()).toHaveTextContent('Todos los perfiles'));
    expect(urls.every((url) => param(url, 'profileId') === null)).toBe(true);
    expect(router.state.location.search).toBe('?perfil=no-existe');
    expect(screen.queryByText(/Mostrando solo/)).toBeNull();
  });

  it('con un perfil elegido no hay «Perfiles vistos» ni Por perfil, y el resto muestra sus datos', async () => {
    analyticsApi((profileId) => (profileId ? { ...ANALYTICS, total: 5 } : ANALYTICS));
    renderWithRouter(<AppRouter />, '/admin?perfil=cp-all');

    const totals = await screen.findByRole('region', { name: 'Totales' });
    await within(totals).findByText('5');
    expect(within(totals).queryByText('Perfiles vistos')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Por perfil' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Por idioma' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Por origen' })).toBeInTheDocument();
  });

  it('la franja ofrece Editar y Ver a un perfil activo', async () => {
    analyticsApi();
    renderWithRouter(<AppRouter />, '/admin?perfil=cp-1');

    const strip = await screen.findByRole('group', { name: 'Perfil elegido' });
    expect(within(strip).getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      '/admin/perfiles/cp-1',
    );
    expect(within(strip).getByRole('link', { name: 'Ver' })).toBeInTheDocument();
    expect(within(strip).getByRole('button', { name: 'Quitar filtro' })).toBeInTheDocument();
  });

  it('un perfil archivado: la franja lo marca, ofrece Editar y no ofrece Ver', async () => {
    analyticsApi();
    renderWithRouter(<AppRouter />, '/admin?perfil=cp-old');

    const strip = await screen.findByRole('group', { name: 'Perfil elegido' });
    expect(within(strip).getByText('archivado')).toBeInTheDocument();
    expect(within(strip).getByRole('link', { name: 'Editar' })).toBeInTheDocument();
    expect(within(strip).queryByRole('link', { name: 'Ver' })).toBeNull();
  });

  it('un perfil sin visitas de personas muestra el estado vacío del perfil', async () => {
    analyticsApi(() => EMPTY_ANALYTICS);
    renderWithRouter(<AppRouter />, '/admin?perfil=cp-1');

    expect(
      await screen.findByText('Este perfil no tuvo visitas de personas en el rango.'),
    ).toBeInTheDocument();
  });

  it('un 404 de la API muestra «Ese perfil ya no existe.» y Ver todos los perfiles quita ?perfil=', async () => {
    analyticsApi((profileId) =>
      profileId
        ? HttpResponse.json(
            { statusCode: 404, message: 'Perfil curado no encontrado' },
            { status: 404 },
          )
        : ANALYTICS,
    );
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin?perfil=cp-1&dias=7');

    expect(await screen.findByText('Ese perfil ya no existe.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver todos los perfiles' }));

    await waitFor(() => expect(router.state.location.search).toBe('?dias=7'));
    expect(await screen.findByRole('region', { name: 'Totales' })).toBeInTheDocument();
  });

  it('si la lista de perfiles falla, el selector queda deshabilitado y se pide sin filtro', async () => {
    const urls = analyticsApi();
    server.use(http.get(`${API}/admin/curated-profiles`, () => HttpResponse.error()));
    renderWithRouter(<AppRouter />, '/admin?perfil=cp-1');

    await screen.findByRole('region', { name: 'Totales' }, { timeout: 5000 });
    expect(selector()).toBeDisabled();
    expect(urls.every((url) => param(url, 'profileId') === null)).toBe(true);
  });
});

describe('DashboardPage — comparación con el período anterior', () => {
  const withDelta = (total: number, previousTotal: number) =>
    analyticsApi(() => ({
      ...ANALYTICS,
      total,
      previous: { ...ANALYTICS.previous, total: previousTotal },
    }));

  const cases: [string, string, number, number, string][] = [
    ['sube', '/admin', 12, 8, '+4 frente a los 30 días anteriores (8)'],
    ['baja', '/admin?dias=7', 3, 5, '\u22122 frente a los 7 días anteriores (5)'],
    ['igual', '/admin?dias=90', 6, 6, 'Igual que los 90 días anteriores (6)'],
    ['sin período anterior', '/admin', 4, 0, 'Sin visitas de personas en los 30 días anteriores'],
    ['último año', '/admin?dias=365', 40, 25, '+15 frente al año anterior (25)'],
    [
      'con un perfil elegido',
      '/admin?perfil=cp-1',
      2,
      0,
      'Sin visitas de personas en los 30 días anteriores',
    ],
  ];

  it.each(cases)('%s', async (_name, route, total, previous, text) => {
    withDelta(total, previous);
    renderWithRouter(<AppRouter />, route);

    const totals = await screen.findByRole('region', { name: 'Totales' });
    expect(await within(totals).findByText(text)).toBeInTheDocument();
  });
});
