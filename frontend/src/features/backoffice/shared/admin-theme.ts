import { useCallback, useSyncExternalStore } from 'react';
import { ADMIN_THEMES, type AdminThemeName } from '@/themes/presets/admin';
import type { ThemeTokens } from '@/themes/tokens';
import { readAdminCookie, writeAdminCookie } from './admin-cookie';

export const ADMIN_THEME_COOKIE = 'admin_theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/** `system` sigue al sistema operativo; `light` y `dark` lo fijan con la cookie. */
export type AdminThemePreference = 'system' | 'light' | 'dark';

/** Cualquier valor desconocido o la ausencia de la cookie equivale a «Sistema». */
export function readAdminThemePreference(): AdminThemePreference {
  const value = readAdminCookie(ADMIN_THEME_COOKIE);
  return value === 'light' || value === 'dark' ? value : 'system';
}

/** «Sistema» borra la cookie; las otras dos la guardan por un año. */
export function writeAdminThemePreference(preference: AdminThemePreference): void {
  writeAdminCookie(ADMIN_THEME_COOKIE, preference === 'system' ? null : preference);
}

const listeners = new Set<() => void>();
// La preferencia vive también en memoria: así el cambio se ve aunque el navegador no devuelva la
// cookie a esta ruta (por ejemplo una pestaña fuera de `/admin`).
let memory: AdminThemePreference | null = null;

function snapshot(): AdminThemePreference {
  return memory ?? readAdminThemePreference();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(DARK_QUERY).matches
    : true;
}

function subscribeSystem(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/** Solo para las pruebas: vuelve a leer la cookie en la próxima lectura. */
export function resetAdminThemeMemory(): void {
  memory = null;
}

export interface AdminTheme {
  preference: AdminThemePreference;
  setPreference: (preference: AdminThemePreference) => void;
  /** Variante efectiva: la preferencia, o el sistema (en vivo) si es «Sistema». */
  name: AdminThemeName;
  tokens: ThemeTokens;
}

/** Tema del panel: la cookie `admin_theme` o, sin ella, `prefers-color-scheme` y sus cambios. */
export function useAdminTheme(): AdminTheme {
  const preference = useSyncExternalStore(subscribe, snapshot, () => 'system' as const);
  const systemDark = useSyncExternalStore(subscribeSystem, systemPrefersDark, () => true);
  const setPreference = useCallback((next: AdminThemePreference) => {
    writeAdminThemePreference(next);
    memory = next;
    for (const listener of listeners) listener();
  }, []);
  const dark = preference === 'system' ? systemDark : preference === 'dark';
  const name: AdminThemeName = dark ? 'admin-dark' : 'admin-light';
  return { preference, setPreference, name, tokens: ADMIN_THEMES[name] };
}
