import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers';
import { AppRouter } from '@/app/router';
import { ANALYTICS } from '@/test/fixtures/admin';
import { makeCuratedProfile } from '@/test/fixtures/curated-profile';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// add-dashboard-profile-filter (D8): bloque «Actividad · últimos 30 días» en Publicación.
// La vista previa depende de un POST con debounce: más de un segundo en un runner cargado.
const PREVIEW_WAIT = { timeout: 5000 };

const ACTIVITY = {
  ...ANALYTICS,
  total: 7,
  previous: { ...ANALYTICS.previous, total: 3 },
  byShareLink: [
    {
      shareLinkId: 'sl-acme',
      code: 'k7m2q9xw4t',
      label: 'Acme',
      slug: 'acme-backend',
      portal: 'linkedin',
      revoked: false,
      views: 4,
    },
  ],
};

/** Registra cada petición al agregado (su URL) y responde con `respond`. */
function analyticsApi(respond: () => Response | typeof ACTIVITY = () => ACTIVITY) {
  const urls: string[] = [];
  server.use(
    http.get(`${API}/admin/analytics/views`, ({ request }) => {
      urls.push(request.url);
      const result = respond();
      return result instanceof Response ? result : HttpResponse.json(result);
    }),
    http.post(`${API}/admin/curated-profiles/preview`, () =>
      HttpResponse.json(makeCuratedProfile()),
    ),
    ...adminHandlers,
  );
  return urls;
}

/** Router en memoria con un `QueryClient` de `staleTime` de producción (los de los helpers de test usan 0). */
function renderWithFreshClient(route: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
  });
  const router = createMemoryRouter([{ path: '*', element: <AppRouter /> }], {
    initialEntries: [route],
  });
  render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

const openBuilder = async (route = '/admin/perfiles/cp-1') => {
  renderWithProviders(<AppRouter />, { route });
  await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);
};

describe('ProfileActivity', () => {
  it('perfil con visitas: cifra, comparación, aperturas por enlace, «Sin enlace» y el enlace al Dashboard', async () => {
    analyticsApi();
    const user = userEvent.setup();
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));

    const block = await screen.findByRole('region', { name: 'Actividad · últimos 30 días' });
    expect(await within(block).findByText('7 visitas de personas')).toBeInTheDocument();
    expect(within(block).getByText('+4 frente a los 30 días anteriores (3)')).toBeInTheDocument();
    const rows = within(block)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(rows).toEqual(['Acme · linkedin4', 'Sin enlace3']);
    expect(within(block).getByRole('link', { name: 'Ver en el Dashboard' })).toHaveAttribute(
      'href',
      '/admin?perfil=cp-1',
    );
  });

  it('sin visitas: el mensaje y el enlace al Dashboard', async () => {
    analyticsApi(() => ({ ...ACTIVITY, total: 0, byShareLink: [] }));
    const user = userEvent.setup();
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));

    const block = await screen.findByRole('region', { name: 'Actividad · últimos 30 días' });
    expect(
      await within(block).findByText('Nadie abrió este perfil en los últimos 30 días.'),
    ).toBeInTheDocument();
    expect(within(block).getByRole('link', { name: 'Ver en el Dashboard' })).toBeInTheDocument();
  });

  it('perfil sin guardar: pide guardar y no llama al agregado', async () => {
    const urls = analyticsApi();
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles/nuevo' });
    await user.click(await screen.findByRole('tab', { name: 'Publicación' }));

    const block = await screen.findByRole('region', { name: 'Actividad · últimos 30 días' });
    expect(within(block).getByText('Guardá el perfil para ver su actividad.')).toBeInTheDocument();
    expect(within(block).queryByRole('link', { name: 'Ver en el Dashboard' })).toBeNull();
    expect(urls).toHaveLength(0);
  });

  it('solo al abrir la pestaña: ninguna petición hasta entrar a Publicación', async () => {
    const urls = analyticsApi();
    const user = userEvent.setup();
    await openBuilder();
    expect(urls).toHaveLength(0);

    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    await screen.findByText('7 visitas de personas');
    expect(urls).toHaveLength(1);
    expect(new URL(urls[0]!).searchParams.get('profileId')).toBe('cp-1');
  });

  it('cambios sin guardar: el bloque no cambia ni pide datos de nuevo', async () => {
    const urls = analyticsApi();
    const user = userEvent.setup();
    renderWithFreshClient('/admin/perfiles/cp-1');
    await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    await screen.findByText('7 visitas de personas');

    await user.click(screen.getByRole('tab', { name: 'Identidad' }));
    await user.type(screen.getByLabelText('Título (es)'), ' X');
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));

    expect(await screen.findByText('7 visitas de personas')).toBeInTheDocument();
    expect(urls).toHaveLength(1);
  });

  it('si la consulta falla: error con Reintentar y el resto de la pestaña operativo', async () => {
    let fail = true;
    analyticsApi(() => (fail ? HttpResponse.json({ message: 'boom' }, { status: 500 }) : ACTIVITY));
    const user = userEvent.setup();
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));

    const block = await screen.findByRole('region', { name: 'Actividad · últimos 30 días' });
    const alert = await within(block).findByRole('alert', undefined, PREVIEW_WAIT);
    expect(alert).toHaveTextContent('No se pudo cargar la actividad del perfil.');
    // El resto de la pestaña sigue ahí.
    expect(screen.getByRole('region', { name: 'Enumeración' })).toBeInTheDocument();

    fail = false;
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    expect(
      await screen.findByText('7 visitas de personas', undefined, PREVIEW_WAIT),
    ).toBeInTheDocument();
  });

  it('misma consulta que el Dashboard: abrir Publicación dentro de los 5 minutos no pide de nuevo', async () => {
    const urls = analyticsApi();
    const user = userEvent.setup();
    const router = renderWithFreshClient('/admin?perfil=cp-1');

    await screen.findByText('Mostrando solo', { exact: false }, PREVIEW_WAIT);
    await screen.findByRole('region', { name: 'Totales' });
    expect(urls).toHaveLength(1);

    await user.click(screen.getByRole('link', { name: 'Editar' }));
    await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));

    expect(await screen.findByText('7 visitas de personas')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/perfiles/cp-1'));
    expect(urls).toHaveLength(1);
  });
});
