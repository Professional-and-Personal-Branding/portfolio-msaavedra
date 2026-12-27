import { screen, waitFor, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeAdminCuratedProfile, makeHealthSummary } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { healthAccessibleName, healthCountsText } from './health-text';
import { queryPageAlert } from '@/test/page-alert';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const LISTO = makeAdminCuratedProfile({ id: 'cp-1', slug: 'listo' });
const AVISOS = makeAdminCuratedProfile({ id: 'cp-2', slug: 'avisos' });
const ERRORES = makeAdminCuratedProfile({ id: 'cp-3', slug: 'errores' });
const ARCHIVADO = makeAdminCuratedProfile({
  id: 'cp-4',
  slug: 'archivado',
  archivedAt: '2026-10-01T00:00:00.000Z',
});

const open = () => renderWithProviders(<AppRouter />, { route: '/admin/perfiles?estado=todos' });

describe('textos de la salud', () => {
  it('cuenta solo lo que tiene hallazgos y respeta el singular', () => {
    expect(healthCountsText({ error: 2, warning: 1, info: 0 })).toBe('2 errores, 1 aviso');
    expect(healthCountsText({ error: 0, warning: 0, info: 1 })).toBe('1 sugerencia');
    expect(healthCountsText({ error: 0, warning: 0, info: 0 })).toBe('');
  });

  it('el nombre accesible lleva el slug, el nivel y los conteos', () => {
    expect(healthAccessibleName('acme', 'warning', { error: 0, warning: 1, info: 2 })).toBe(
      'Salud de acme: Con avisos, 1 aviso, 2 sugerencias',
    );
    expect(healthAccessibleName('acme', 'ok', { error: 0, warning: 0, info: 0 })).toBe(
      'Salud de acme: Listo',
    );
  });
});

describe('ProfilesPage — semáforo de salud', () => {
  it('Un semáforo por fila: Listo, Con avisos y Con errores, con una sola petición de salud', async () => {
    let requests = 0;
    server.use(
      http.get(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json([LISTO, AVISOS, ERRORES, ARCHIVADO]),
      ),
      http.get(`${API}/admin/consistency/curated-profiles`, () => {
        requests += 1;
        return HttpResponse.json([
          makeHealthSummary({ id: 'cp-1', slug: 'listo' }),
          makeHealthSummary({
            id: 'cp-2',
            slug: 'avisos',
            level: 'warning',
            summary: { error: 0, warning: 1, info: 0 },
          }),
          makeHealthSummary({
            id: 'cp-3',
            slug: 'errores',
            level: 'error',
            summary: { error: 2, warning: 0, info: 1 },
          }),
          makeHealthSummary({ id: 'cp-4', slug: 'archivado', level: 'archived' }),
        ]);
      }),
      ...adminHandlers,
    );
    open();

    const listo = await screen.findByRole('link', { name: 'Salud de listo: Listo' });
    expect(listo).toHaveAttribute('href', '/admin/perfiles/cp-1?tab=publicacion');
    expect(within(listo).getByText('Listo')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Salud de avisos: Con avisos, 1 aviso' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Salud de errores: Con errores, 2 errores, 1 sugerencia' }),
    ).toBeVisible();
    // El archivado no se pinta.
    expect(screen.queryByRole('link', { name: /Salud de archivado/ })).toBeNull();
    expect(requests).toBe(1);
  });

  it('Si la salud falla, la lista se ve igual, sin semáforo y sin mensaje de error', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([LISTO])),
      http.get(`${API}/admin/consistency/curated-profiles`, () =>
        HttpResponse.json({ statusCode: 500, message: 'boom' }, { status: 500 }),
      ),
      ...adminHandlers,
    );
    open();
    await screen.findByRole('link', { name: 'Editar listo' });
    await waitFor(() => expect(screen.queryByRole('link', { name: /^Salud de/ })).toBeNull());
    expect(queryPageAlert()).toBeNull();
  });
});
