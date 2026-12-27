import { http, HttpResponse, type HttpHandler } from 'msw';
import { ADMIN } from './fixtures/admin';
import { API } from './msw';
import { unauthorized } from './msw-admin';

/**
 * Sesión simulada que se puede vencer en medio de un test (change `add-admin-session-reauth`):
 * mientras `expired` es true, `GET /api/auth/me` y cualquier ruta que use `guard` responden 401;
 * un login correcto la restablece. Los handlers van antes que `adminHandlers`: gana el primero.
 */
export function expirableSession() {
  const state = { expired: false, logins: 0 };
  const handlers: HttpHandler[] = [
    http.get(`${API}/auth/me`, () => (state.expired ? unauthorized() : HttpResponse.json(ADMIN))),
    http.post(`${API}/auth/login`, () => {
      state.expired = false;
      state.logins += 1;
      return HttpResponse.json({
        accessToken: 'jwt.de.prueba',
        tokenType: 'Bearer',
        expiresIn: 86400,
        user: ADMIN,
      });
    }),
  ];
  /** Envuelve una respuesta: 401 con la sesión vencida, la propia en otro caso. */
  const guard =
    <T extends Response | Promise<Response>>(respond: () => T) =>
    (): Response | Promise<Response> =>
      state.expired ? unauthorized() : respond();
  return { state, handlers, guard };
}
