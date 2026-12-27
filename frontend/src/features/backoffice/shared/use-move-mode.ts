import { useCallback, useState } from 'react';
import { moveItem } from './move-item';

/** Rango inclusivo de posiciones por las que puede moverse el ítem (todo el listado o su grupo). */
export type MoveRange = readonly [from: number, to: number];

export interface MoveSession {
  /** Lista que se mueve (`projects`, `category:<id>`…): una pantalla puede tener varias. */
  scope: string;
  id: string;
  name: string;
  /** Ids de la lista completa antes de mover (lo que se restaura al cancelar). */
  original: readonly string[];
  /** Orden provisorio, el que se guarda al confirmar. */
  order: readonly string[];
  range: MoveRange;
  groupLabel?: string;
}

export interface MoveStartParams {
  scope: string;
  id: string;
  name: string;
  /** Ids de la lista completa, en su orden actual. */
  ids: readonly string[];
  range?: MoveRange;
  /** «2023-01»: se agrega al anuncio cuando el movimiento queda dentro de un grupo. */
  groupLabel?: string;
}

export interface MoveMode {
  session: MoveSession | null;
  /** Texto de la región `role="status"` (ver `MoveStatus`). */
  announcement: string;
  /** Anuncia otro mensaje de la pantalla en la misma región (p. ej. «salió del filtro»). */
  announce: (message: string) => void;
  start: (params: MoveStartParams) => void;
  step: (delta: -1 | 1) => void;
  toEdge: (edge: 'start' | 'end') => void;
  commit: () => void;
  cancel: () => void;
  /** Los ítems de `scope` en el orden provisorio si hay un movimiento en curso en esa lista. */
  orderFor: <T extends { id: string }>(scope: string, items: readonly T[]) => T[];
  /** Posición (1 en adelante) del ítem dentro de su rango, o `null` si no está en movimiento. */
  positionOf: (scope: string, id: string) => { index: number; total: number } | null;
}

function describePosition(session: MoveSession, order: readonly string[]): string {
  const index = order.indexOf(session.id) - session.range[0] + 1;
  const total = session.range[1] - session.range[0] + 1;
  const where = session.groupLabel ? ` en ${session.groupLabel}` : '';
  return `${session.name}: posición ${index} de ${total}${where}`;
}

/**
 * Estado del modo mover de una pantalla (D5 de `add-inline-visibility-and-reorder`): una sola
 * fila a la vez en toda la pantalla; el orden provisorio vive acá y solo se guarda al confirmar,
 * con una única llamada a `onCommit(scope, ids)`.
 */
export function useMoveMode({
  onCommit,
}: {
  onCommit: (scope: string, ids: string[]) => void;
}): MoveMode {
  const [session, setSession] = useState<MoveSession | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const start = useCallback((params: MoveStartParams) => {
    const range: MoveRange = params.range ?? [0, params.ids.length - 1];
    const next: MoveSession = {
      scope: params.scope,
      id: params.id,
      name: params.name,
      original: params.ids,
      order: params.ids,
      range,
      groupLabel: params.groupLabel,
    };
    setSession(next);
    setAnnouncement(describePosition(next, next.order));
  }, []);

  const moveTo = useCallback(
    (resolveTarget: (current: MoveSession, from: number) => number) => {
      if (!session) return;
      const from = session.order.indexOf(session.id);
      const to = Math.min(
        Math.max(resolveTarget(session, from), session.range[0]),
        session.range[1],
      );
      if (to === from) return;
      const order = moveItem([...session.order], from, to);
      setSession({ ...session, order });
      setAnnouncement(describePosition(session, order));
    },
    [session],
  );

  const step = useCallback((delta: -1 | 1) => moveTo((_current, from) => from + delta), [moveTo]);

  const toEdge = useCallback(
    (edge: 'start' | 'end') =>
      moveTo((current) => (edge === 'start' ? current.range[0] : current.range[1])),
    [moveTo],
  );

  const commit = useCallback(() => {
    if (!session) return;
    const changed = session.order.some((id, index) => id !== session.original[index]);
    setSession(null);
    if (!changed) {
      setAnnouncement('Sin cambios');
      return;
    }
    setAnnouncement('Orden guardado');
    onCommit(session.scope, [...session.order]);
  }, [session, onCommit]);

  const cancel = useCallback(() => {
    if (!session) return;
    setSession(null);
    setAnnouncement('Movimiento cancelado');
  }, [session]);

  const orderFor = useCallback(
    <T extends { id: string }>(scope: string, items: readonly T[]): T[] => {
      if (!session || session.scope !== scope) return [...items];
      const byId = new Map(items.map((item) => [item.id, item]));
      const ordered = session.order.flatMap((id) => {
        const item = byId.get(id);
        return item ? [item] : [];
      });
      // Ítems que el orden provisorio no conoce (alta durante el movimiento): al final.
      const known = new Set(session.order);
      return [...ordered, ...items.filter((item) => !known.has(item.id))];
    },
    [session],
  );

  const positionOf = useCallback(
    (scope: string, id: string) => {
      if (!session || session.scope !== scope || session.id !== id) return null;
      return {
        index: session.order.indexOf(id) - session.range[0] + 1,
        total: session.range[1] - session.range[0] + 1,
      };
    },
    [session],
  );

  return {
    session,
    announcement,
    announce: setAnnouncement,
    start,
    step,
    toEdge,
    commit,
    cancel,
    orderFor,
    positionOf,
  };
}
