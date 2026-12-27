import { useCallback, useSyncExternalStore } from 'react';
import { readAdminCookie, writeAdminCookie } from './admin-cookie';

export const ADMIN_NAV_COOKIE = 'admin_nav';

/** `true` si la cookie `admin_nav` vale `icons`; cualquier otro valor o su ausencia, expandida. */
export function readAdminNavCollapsed(): boolean {
  return readAdminCookie(ADMIN_NAV_COOKIE) === 'icons';
}

const listeners = new Set<() => void>();
let memory: boolean | null = null;

function snapshot(): boolean {
  return memory ?? readAdminNavCollapsed();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Solo para las pruebas: vuelve a leer la cookie en la próxima lectura. */
export function resetAdminNavMemory(): void {
  memory = null;
}

/** Estado de la barra lateral (D3): colapsada a íconos, recordada en la cookie `admin_nav`. */
export function useAdminNavCollapsed(): [boolean, (collapsed: boolean) => void] {
  const collapsed = useSyncExternalStore(subscribe, snapshot, () => false);
  const setCollapsed = useCallback((next: boolean) => {
    writeAdminCookie(ADMIN_NAV_COOKIE, next ? 'icons' : null);
    memory = next;
    for (const listener of listeners) listener();
  }, []);
  return [collapsed, setCollapsed];
}
