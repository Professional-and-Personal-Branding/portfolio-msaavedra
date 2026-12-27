/**
 * Cookies de preferencias del panel (`admin_theme`, `admin_nav`; D2 y D3 de
 * `restyle-admin-shell-and-components`). Son del cliente: `Path=/admin` evita que viajen a
 * `/api/*` o a la vista pública, `SameSite=Strict` que salgan en una navegación de otro sitio, y
 * `Secure` se agrega solo con HTTPS. Nunca `localStorage` ni `sessionStorage` (`CLAUDE.md`).
 */
const ONE_YEAR_SECONDS = 31_536_000;

/** Valor de la cookie, o `null` si no existe (o si no hay `document`, como en SSR). */
export function readAdminCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  for (const part of document.cookie.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() === name) {
      return decodeURIComponent(part.slice(separator + 1).trim());
    }
  }
  return null;
}

/** Escribe la cookie por un año; con `null` la borra (`Max-Age=0`). */
export function writeAdminCookie(name: string, value: string | null): void {
  if (typeof document === 'undefined') return;
  const secure = globalThis.location?.protocol === 'https:' ? '; Secure' : '';
  const age = value === null ? 0 : ONE_YEAR_SECONDS;
  document.cookie = `${name}=${encodeURIComponent(value ?? '')}; Path=/admin; SameSite=Strict; Max-Age=${age}${secure}`;
}
