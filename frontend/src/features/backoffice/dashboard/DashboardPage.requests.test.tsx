import type { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { AppProviders } from '@/app/providers';
import { createQueryClient } from '@/app/query-client';
import { ANALYTICS, makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';

// Change `fix-admin-duplicate-analytics-request` (D3 y D4): el Dashboard pide el agregado de visitas
// una sola vez por combinación de from, to y profileId, en un teléfono y en escritorio, con
// StrictMode (que monta dos veces en desarrollo) y con la caché real de la aplicación (staleTime de
// 5 minutos). Se cuenta en la red (MSW), no en la caché de TanStack Query.

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

const VIEWPORTS = [
  { name: 'teléfono (375)', width: 375 },
  { name: 'escritorio (1280)', width: 1280 },
] as const;

/** `matchMedia` que resuelve `min-width` y `max-width` contra el ancho simulado. */
function stubViewport(width: number): void {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('matchMedia', (query: string): MediaQueryList => {
    const min = /\(min-width:\s*(\d+)px\)/.exec(query);
    const max = /\(max-width:\s*(\d+)px\)/.exec(query);
    const matches =
      (min === null || width >= Number(min[1])) && (max === null || width <= Number(max[1]));
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    };
  });
}

interface Pedido {
  from: string | null;
  to: string | null;
  profileId: string | null;
}

/** Registra cada `GET /api/admin/analytics/views`; la lista de perfiles llega después, como en la red. */
function registrarPedidos(): Pedido[] {
  const pedidos: Pedido[] = [];
  server.use(
    http.get(`${API}/admin/analytics/views`, ({ request }) => {
      const query = new URL(request.url).searchParams;
      pedidos.push({
        from: query.get('from'),
        to: query.get('to'),
        profileId: query.get('profileId'),
      });
      return HttpResponse.json(ANALYTICS);
    }),
    http.get(`${API}/admin/curated-profiles`, async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
      return HttpResponse.json([makeAdminCuratedProfile()]);
    }),
    ...adminHandlers,
  );
  return pedidos;
}

/** `AppRouter` con StrictMode y la caché real (`createQueryClient`), sin los valores de los demás tests. */
function renderPanel(route: string, queryClient: QueryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '*', element: <AppRouter /> }], {
    initialEntries: [route],
  });
  return render(
    <StrictMode>
      <AppProviders queryClient={queryClient}>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  );
}

/** Espera a que el Dashboard muestre datos y a que la red se aquiete. */
async function esperarDashboard(): Promise<void> {
  await screen.findByRole('region', { name: 'Totales' });
  await new Promise((resolve) => setTimeout(resolve, 150));
}

const iguales = (pedidos: Pedido[], clave: (p: Pedido) => string): Record<string, number> =>
  pedidos.reduce<Record<string, number>>((acc, p) => {
    acc[clave(p)] = (acc[clave(p)] ?? 0) + 1;
    return acc;
  }, {});

describe.each(VIEWPORTS)('Dashboard — un pedido por combinación de filtros, $name', ({ width }) => {
  beforeEach(() => stubViewport(width));

  it('/admin pide una sola vez el agregado de 30 días, sin profileId', async () => {
    const pedidos = registrarPedidos();

    renderPanel('/admin');
    await esperarDashboard();

    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]!.profileId).toBeNull();
    const dias =
      (Date.parse(`${pedidos[0]!.to!}T00:00:00Z`) - Date.parse(`${pedidos[0]!.from!}T00:00:00Z`)) /
      86_400_000;
    expect(dias).toBe(29); // rango cerrado de 30 días
  });

  it('/admin?dias=7 pide una sola vez el agregado de 7 días', async () => {
    const pedidos = registrarPedidos();

    renderPanel('/admin?dias=7');
    await esperarDashboard();

    expect(pedidos).toHaveLength(1);
    const dias =
      (Date.parse(`${pedidos[0]!.to!}T00:00:00Z`) - Date.parse(`${pedidos[0]!.from!}T00:00:00Z`)) /
      86_400_000;
    expect(dias).toBe(6);
  });

  it('/admin?perfil=<id>&dias=7 espera la lista de perfiles: un solo pedido y ninguno sin profileId', async () => {
    const pedidos = registrarPedidos();

    renderPanel('/admin?perfil=cp-1&dias=7');
    await esperarDashboard();

    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]!.profileId).toBe('cp-1');
    expect(pedidos.filter((p) => p.profileId === null)).toHaveLength(0);
  });

  it('pasar de 30 a 7 días y volver a 30 no repite el pedido de 30', async () => {
    const pedidos = registrarPedidos();
    const user = userEvent.setup();

    renderPanel('/admin');
    await esperarDashboard();

    await user.click(screen.getByRole('combobox', { name: 'Rango de fechas' }));
    await user.click(await screen.findByRole('option', { name: 'Últimos 7 días' }));
    await waitFor(() => expect(pedidos).toHaveLength(2));
    await esperarDashboard();

    await user.click(screen.getByRole('combobox', { name: 'Rango de fechas' }));
    await user.click(await screen.findByRole('option', { name: 'Últimos 30 días' }));
    await esperarDashboard();

    // Uno para 30 días y uno para 7: el regreso a 30 sale de la caché (staleTime de 5 minutos).
    expect(pedidos).toHaveLength(2);
    expect(Object.values(iguales(pedidos, (p) => `${p.from}|${p.to}|${p.profileId}`))).toEqual([
      1, 1,
    ]);
  });
});
