import { create } from 'zustand';

/**
 * Espera compartida del cambio de perfil (D1 de `polish-motion-range-and-nav-pending`). Cada
 * instancia de `useProfileNavigation` pierde su estado local cuando Radix cierra el menú y desmonta
 * el enlace; en un store, la barra superior sabe que hay una navegación pendiente y a qué perfil.
 * Gana el último clic: solo el último intento puede limpiar la espera.
 */
interface PendingProfileState {
  /** Perfil por el que se espera la respuesta, o `null`. */
  pendingSlug: string | null;
  /** Número del último intento; sirve para que uno viejo no pise al nuevo. */
  attempt: number;
  /** Registra un intento nuevo para `slug` y devuelve su número. */
  start: (slug: string) => number;
  /** Cierra el intento; devuelve `false` si un clic posterior ya lo reemplazó (no limpia nada). */
  finish: (attempt: number) => boolean;
}

export const usePendingProfileStore = create<PendingProfileState>((set, get) => ({
  pendingSlug: null,
  attempt: 0,
  start: (slug) => {
    const attempt = get().attempt + 1;
    set({ pendingSlug: slug, attempt });
    return attempt;
  },
  finish: (attempt) => {
    if (get().attempt !== attempt) return false;
    set({ pendingSlug: null });
    return true;
  },
}));
