import { create } from 'zustand';
import type { ProfileDraft } from './profile-draft';

/** Copia de un borrador del constructor que se interrumpió al vencer la sesión (D8). */
export interface DraftSnapshot {
  draft: ProfileDraft;
  /** `updatedAt` del perfil cuando se guardó la copia; `null` en un perfil nuevo. */
  baseUpdatedAt: string | null;
  /** Momento de la copia (ms desde la época). */
  savedAt: number;
}

/** Clave de la ficha: `perfil:<id>` para uno guardado y `perfil:nuevo` para el alta. */
export function draftKey(id: string | undefined): string {
  return id ? `perfil:${id}` : 'perfil:nuevo';
}

interface DraftRecoveryState {
  entries: Record<string, DraftSnapshot>;
  save: (key: string, snapshot: DraftSnapshot) => void;
  remove: (key: string) => void;
  clear: () => void;
}

/**
 * Solo en memoria de la pestaña (D8): sin `localStorage`, `sessionStorage` ni IndexedDB. Una
 * recarga o una pestaña nueva la pierden, como hoy. Solo la escribe «Ir al login» y solo si la
 * ficha tenía cambios sin guardar.
 */
export const useDraftRecoveryStore = create<DraftRecoveryState>((set) => ({
  entries: {},
  save: (key, snapshot) => set((state) => ({ entries: { ...state.entries, [key]: snapshot } })),
  remove: (key) =>
    set((state) => {
      if (!(key in state.entries)) return state;
      const rest = { ...state.entries };
      delete rest[key];
      return { entries: rest };
    }),
  clear: () => set({ entries: {} }),
}));
