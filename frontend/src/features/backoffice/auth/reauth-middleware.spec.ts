import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import { api } from '@/shared/lib/api-client';
import { API, http, HttpResponse, server } from '@/test/msw';
import { unauthorized } from '@/test/msw-admin';
import { installReauthMiddleware, uninstallReauthMiddleware } from './reauth-middleware';
import { useReauthStore } from './reauth-store';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const store = () => useReauthStore.getState();

beforeEach(() => {
  store().reset();
  store().markSession({ id: 'a1', email: 'a@x.com' });
  uninstallReauthMiddleware();
  installReauthMiddleware();
});

/** Registra cada petición recibida como «MÉTODO ruta»; las rutas dan 401 o 200 según `status()`. */
function recordingApi(status: () => number) {
  const calls: string[] = [];
  const answer = (method: string, path: string) => {
    calls.push(`${method} ${path}`);
    return status() === 401 ? unauthorized() : HttpResponse.json({ id: 'x', ok: true });
  };
  server.use(
    http.patch(`${API}/admin/curated-profiles/:id`, () =>
      answer('PATCH', '/api/admin/curated-profiles/cp-1'),
    ),
    http.put(`${API}/admin/profile`, () => answer('PUT', '/api/admin/profile')),
    http.post(`${API}/admin/curated-profiles/:id/share-links`, () =>
      answer('POST', '/api/admin/curated-profiles/cp-1/share-links'),
    ),
    http.post(`${API}/admin/curated-profiles/preview`, () =>
      answer('POST', '/api/admin/curated-profiles/preview'),
    ),
    http.post(`${API}/admin/profile/preview`, () => answer('POST', '/api/admin/profile/preview')),
    http.delete(`${API}/admin/experiences/:id`, () =>
      answer('DELETE', '/api/admin/experiences/exp-1'),
    ),
    http.get(`${API}/admin/experiences`, () => answer('GET', '/api/admin/experiences')),
    http.post(`${API}/auth/password`, () => answer('POST', '/api/auth/password')),
  );
  return calls;
}

const patch = () =>
  api.PATCH('/api/admin/curated-profiles/{id}', {
    params: { path: { id: 'cp-1' } },
    body: {} as never,
  });

describe('reauth-middleware', () => {
  it('un PATCH con 401 espera, se reenvía una vez y resuelve con el 200', async () => {
    let expired = true;
    const calls = recordingApi(() => (expired ? 401 : 200));
    const result = patch();

    await waitFor(() => expect(store().status).toBe('expired'));
    expect(calls).toEqual(['PATCH /api/admin/curated-profiles/cp-1']);
    expired = false;
    store().resolveReauth();

    const { response, data } = await result;
    expect(response.status).toBe(200);
    expect(data).toMatchObject({ ok: true });
    expect(calls).toEqual([
      'PATCH /api/admin/curated-profiles/cp-1',
      'PATCH /api/admin/curated-profiles/cp-1',
    ]);
  });

  it('un PUT hace lo mismo', async () => {
    let expired = true;
    const calls = recordingApi(() => (expired ? 401 : 200));
    const result = api.PUT('/api/admin/profile', { body: {} as never });

    await waitFor(() => expect(store().status).toBe('expired'));
    expired = false;
    store().resolveReauth();

    expect((await result).response.status).toBe(200);
    expect(calls).toEqual(['PUT /api/admin/profile', 'PUT /api/admin/profile']);
  });

  it('un POST y un DELETE con 401 no se reenvían y suman acciones sin completar', async () => {
    const calls = recordingApi(() => 401);

    const post = await api.POST('/api/admin/curated-profiles/{id}/share-links', {
      params: { path: { id: 'cp-1' } },
      body: { label: 'Acme' },
    });
    const del = await api.DELETE('/api/admin/experiences/{id}', {
      params: { path: { id: 'exp-1' } },
    });

    expect(post.response.status).toBe(401);
    expect(del.response.status).toBe(401);
    expect(calls).toEqual([
      'POST /api/admin/curated-profiles/cp-1/share-links',
      'DELETE /api/admin/experiences/exp-1',
    ]);
    expect(store().skipped).toBe(2);
    // El diálogo se abre igual: el owner tiene que volver a entrar para repetirlas.
    expect(store().status).toBe('expired');
  });

  it('los dos preview no suman acciones sin completar', async () => {
    const calls = recordingApi(() => 401);
    await api.POST('/api/admin/curated-profiles/preview', { body: {} as never });
    await api.POST('/api/admin/profile/preview', { body: {} as never });
    expect(calls).toHaveLength(2);
    expect(store().skipped).toBe(0);
  });

  it('un GET con 401 pasa tal cual', async () => {
    const calls = recordingApi(() => 401);
    const result = await api.GET('/api/admin/experiences');
    expect(result.response.status).toBe(401);
    expect(calls).toEqual(['GET /api/admin/experiences']);
    expect(store()).toMatchObject({ skipped: 0, status: 'active', pending: null });
  });

  it('un 401 de /api/auth/password no abre nada', async () => {
    const calls = recordingApi(() => 401);
    const result = await api.POST('/api/auth/password', {
      body: { currentPassword: 'x', newPassword: 'y' },
    });
    expect(result.response.status).toBe(401);
    expect(calls).toEqual(['POST /api/auth/password']);
    expect(store()).toMatchObject({ skipped: 0, status: 'active', pending: null });
  });

  it('cancelar devuelve el 401 original y no reenvía', async () => {
    const calls = recordingApi(() => 401);
    const result = patch();
    await waitFor(() => expect(store().status).toBe('expired'));
    store().cancelReauth();

    expect((await result).response.status).toBe(401);
    expect(calls).toHaveLength(1);
  });

  it('un reenvío con 401 no vuelve a esperar', async () => {
    const calls = recordingApi(() => 401);
    const result = patch();
    await waitFor(() => expect(store().status).toBe('expired'));
    store().resolveReauth();

    expect((await result).response.status).toBe(401);
    expect(calls).toHaveLength(2);
    expect(store().pending).toBeNull();
  });

  it('sin sesión establecida en la pestaña no espera', async () => {
    store().reset();
    const calls = recordingApi(() => 401);
    const result = await patch();
    expect(result.response.status).toBe(401);
    expect(calls).toHaveLength(1);
    expect(store()).toMatchObject({ status: 'active', pending: null });
  });

  it('instalar dos veces no duplica el reenvío', async () => {
    installReauthMiddleware();
    installReauthMiddleware();
    let expired = true;
    const calls = recordingApi(() => (expired ? 401 : 200));
    const result = patch();
    await waitFor(() => expect(store().status).toBe('expired'));
    expired = false;
    store().resolveReauth();
    await result;
    expect(calls).toHaveLength(2);
  });

  it('varios PATCH a la vez comparten una sola espera y se reenvían cada uno una vez', async () => {
    let expired = true;
    const calls = recordingApi(() => (expired ? 401 : 200));
    const results = [patch(), patch(), patch()];
    await waitFor(() => expect(calls).toHaveLength(3));
    expired = false;
    store().resolveReauth();
    const settled = await Promise.all(results);

    expect(settled.map((r) => r.response.status)).toEqual([200, 200, 200]);
    expect(calls).toHaveLength(6);
  });
});
