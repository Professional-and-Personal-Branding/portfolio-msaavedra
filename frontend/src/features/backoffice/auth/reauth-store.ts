import { create } from 'zustand';

/** `active`: sin diálogo. `expired`: venció la sesión. `renewing`: se abrió desde el aviso «vence a las…». */
export type ReauthStatus = 'active' | 'expired' | 'renewing';
export type ReauthReason = 'expired' | 'renew';

/** La promesa que comparten todas las escrituras retenidas mientras el diálogo está abierto. */
interface Deferred {
  promise: Promise<void>;
  resolve: () => void;
  reject: (reason: unknown) => void;
}

function createDeferred(): Deferred {
  let resolve!: () => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  // Quien espera la maneja; sin esto, rechazar una promesa sin oyentes queda como no manejada.
  promise.catch(() => undefined);
  return { promise, resolve, reject };
}

/** Cancelar la reautenticación rechaza a todas las escrituras en espera. */
export class ReauthCancelledError extends Error {
  constructor() {
    super('Reautenticación cancelada');
    this.name = 'ReauthCancelledError';
  }
}

interface ReauthState {
  /** La pestaña ya vio un `/me` con 200: solo entonces un 401 abre el diálogo en lugar de redirigir. */
  hadSession: boolean;
  adminId: string | null;
  email: string | null;
  status: ReauthStatus;
  reason: ReauthReason;
  /** `POST` y `DELETE` que dieron 401 y no se reintentan (D6). */
  skipped: number;
  /** Cuántas acciones no se completaron, para el aviso posterior al diálogo. 0 = sin aviso. */
  incomplete: number;
  pending: Deferred | null;

  markSession: (admin: { id: string; email: string }) => void;
  /** Abre el diálogo por una sesión vencida (si ya está abierto, no cambia el motivo). */
  expire: () => void;
  /** Abre el diálogo desde la franja «Tu sesión vence a las…». */
  openRenew: () => void;
  /** Cierra el diálogo de renovación sin entrar: no toca a las escrituras en espera. */
  closeRenew: () => void;
  waitForReauth: () => Promise<void>;
  /** Se reautenticó el mismo administrador: libera a las escrituras, cierra y cuenta lo no reintentado. */
  resolveReauth: () => void;
  cancelReauth: () => void;
  noteSkipped: () => void;
  consumeSkipped: () => number;
  dismissIncomplete: () => void;
  /** Vuelve al estado inicial (cerrar sesión, otro administrador, tests). */
  reset: () => void;
}

const INITIAL = {
  hadSession: false,
  adminId: null,
  email: null,
  status: 'active' as ReauthStatus,
  reason: 'expired' as ReauthReason,
  skipped: 0,
  incomplete: 0,
  pending: null,
};

export const useReauthStore = create<ReauthState>((set, get) => ({
  ...INITIAL,

  markSession: ({ id, email }) => set({ hadSession: true, adminId: id, email }),

  expire: () => {
    if (get().status === 'expired') return;
    set({ status: 'expired', reason: 'expired' });
  },

  openRenew: () => {
    if (get().status !== 'active') return;
    set({ status: 'renewing', reason: 'renew' });
  },

  closeRenew: () => {
    if (get().status === 'renewing') set({ status: 'active', reason: 'expired' });
  },

  waitForReauth: () => {
    const current = get().pending;
    if (current) return current.promise;
    const deferred = createDeferred();
    set({ pending: deferred });
    return deferred.promise;
  },

  resolveReauth: () => {
    const { pending, skipped } = get();
    set({ status: 'active', reason: 'expired', pending: null, incomplete: skipped, skipped: 0 });
    pending?.resolve();
  },

  cancelReauth: () => {
    const { pending } = get();
    set({ pending: null, skipped: 0 });
    pending?.reject(new ReauthCancelledError());
  },

  noteSkipped: () => set((state) => ({ skipped: state.skipped + 1 })),

  consumeSkipped: () => {
    const { skipped } = get();
    set({ skipped: 0 });
    return skipped;
  },

  dismissIncomplete: () => set({ incomplete: 0 }),

  reset: () => {
    get().pending?.reject(new ReauthCancelledError());
    set({ ...INITIAL });
  },
}));

/** Texto del aviso de acciones sin completar (singular y plural). */
export function incompleteActionsMessage(count: number): string {
  return count === 1
    ? '1 acción no se completó: volvé a hacerla'
    : `${count} acciones no se completaron: volvé a hacerlas`;
}

// ── Copia del borrador al elegir «Ir al login» (D8) ─────────────────────────────────────────────

type SnapshotListener = () => void;
const snapshotListeners = new Set<SnapshotListener>();

/** El constructor se suscribe para guardar su borrador cuando el diálogo lo pide. */
export function onDraftSnapshotRequest(listener: SnapshotListener): () => void {
  snapshotListeners.add(listener);
  return () => {
    snapshotListeners.delete(listener);
  };
}

/** Pide a las fichas montadas que dejen una copia de su borrador (solo si tienen cambios). */
export function requestDraftSnapshot(): void {
  for (const listener of [...snapshotListeners]) listener();
}
