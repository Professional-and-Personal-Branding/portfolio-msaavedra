import { resetAdminNavMemory } from '@/features/backoffice/shared/admin-nav-state';
import { resetAdminThemeMemory } from '@/features/backoffice/shared/admin-theme';

/**
 * Deja las preferencias del panel (cookies `admin_theme` y `admin_nav`) como en una primera visita.
 * Las cookies tienen `Path=/admin`: jsdom solo las devuelve desde una URL bajo `/admin`, así que
 * se ubica `window.location` ahí (el router de los tests es en memoria y no la toca).
 */
export function resetAdminPreferences(): void {
  window.history.pushState({}, '', '/admin');
  for (const name of ['admin_theme', 'admin_nav']) {
    document.cookie = `${name}=; Path=/admin; Max-Age=0`;
  }
  resetAdminThemeMemory();
  resetAdminNavMemory();
}

/** Valor crudo de una cookie visible desde `/admin`, o `null`. */
export function adminCookie(name: string): string | null {
  const entry = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : null;
}
