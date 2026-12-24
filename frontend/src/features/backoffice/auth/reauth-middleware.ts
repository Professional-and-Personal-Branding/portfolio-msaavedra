import type { Middleware } from 'openapi-fetch';
import { api } from '@/shared/lib/api-client';
import { useReauthStore } from './reauth-store';

const ADMIN_PREFIX = '/api/admin/';

/**
 * Los dos `POST` de vista previa son lecturas (van dentro de un `useQuery`): se vuelven a pedir
 * al reautenticar y no cuentan como acción sin completar.
 */
const PREVIEW_PATHS = new Set([
  '/api/admin/curated-profiles/preview',
  '/api/admin/profile/preview',
]);

const clones = new WeakMap<Request, Request>();

function pathOf(url: string): string {
  try {
    return new URL(url, globalThis.location?.origin ?? 'http://localhost').pathname;
  } catch {
    return url;
  }
}

/**
 * Reintento en el transporte (D6 de `add-admin-session-reauth`): un `PATCH` o `PUT` a
 * `/api/admin/*` que recibe 401 con la sesión ya establecida queda en espera hasta que el owner
 * vuelve a entrar y se reenvía **una sola vez**. Un `POST` o `DELETE` no se reenvía (duplicaría o
 * borraría algo que el owner ya no quiere): se cuenta y se vuelve a ofrecer. Las lecturas se
 * vuelven a pedir con la invalidación del diálogo. Las rutas `/api/auth/*` no pasan por acá.
 * La mutación ve una sola respuesta, la del reenvío, así que ninguna pantalla cambia.
 */
export const reauthMiddleware: Middleware = {
  onRequest({ request }) {
    const method = request.method.toUpperCase();
    if ((method === 'PATCH' || method === 'PUT') && pathOf(request.url).startsWith(ADMIN_PREFIX)) {
      clones.set(request, request.clone());
    }
    return undefined;
  },

  async onResponse({ request, response }) {
    if (response.status !== 401) return undefined;
    const path = pathOf(request.url);
    if (!path.startsWith(ADMIN_PREFIX)) return undefined;
    const store = useReauthStore.getState();
    if (!store.hadSession) return undefined;

    const method = request.method.toUpperCase();
    if (method === 'PATCH' || method === 'PUT') {
      const clone = clones.get(request);
      if (!clone) return undefined;
      clones.delete(request);
      store.expire();
      try {
        await store.waitForReauth();
      } catch {
        return undefined; // «Ir al login» o otro administrador: el 401 original
      }
      // La cookie nueva viaja sola (`credentials: 'include'`). Fuera del cliente: no vuelve a esperar.
      return globalThis.fetch(clone);
    }

    if ((method === 'POST' || method === 'DELETE') && !PREVIEW_PATHS.has(path)) {
      store.noteSkipped();
      store.expire();
    }
    return undefined;
  },
};

let installed = false;

/** Registra el middleware una sola vez, al cargar el chunk del panel. */
export function installReauthMiddleware(): void {
  if (installed) return;
  installed = true;
  api.use(reauthMiddleware);
}

/** Solo para tests: saca el middleware para volver a instalarlo en un estado limpio. */
export function uninstallReauthMiddleware(): void {
  if (!installed) return;
  installed = false;
  api.eject(reauthMiddleware);
}
