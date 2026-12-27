import { useCallback, useLayoutEffect, useRef } from 'react';

export interface RowFocus {
  /** Callback ref del botón «Más» de la fila `id`. */
  register: (id: string) => (element: HTMLButtonElement | null) => void;
  /** Avisa que la fila `id` va a salir de la lista (borrado u ocultado que la saca de un filtro). */
  expectRemoval: (id: string) => void;
  /** El borrado falló: la fila sigue, no hay foco que mover. */
  cancelRemoval: (id: string) => void;
}

/**
 * Foco después de borrar u ocultar (D9 de `add-safe-delete-with-impact`): cuando la fila marcada
 * desaparece, el foco pasa al «Más» de la fila siguiente, o al de la anterior si era la última,
 * o a la acción del estado vacío si la lista quedó sin filas. Si la fila sigue en la lista no
 * hace nada: el diálogo devuelve el foco a su «Más» (`useReturnFocus`). Solo actúa sobre lo que
 * dispara el diálogo; el Switch de la fila mueve su propio foco (change 6).
 *
 * `rowIds` son las filas que se ven, en orden; `emptyTarget` da el elemento del estado vacío.
 */
export function useRowFocusAfterRemoval(
  rowIds: readonly string[],
  emptyTarget: () => HTMLElement | null | undefined,
): RowFocus {
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const pending = useRef<{ id: string; neighbors: string[] } | null>(null);
  const latestIds = useRef(rowIds);
  const latestEmpty = useRef(emptyTarget);
  useLayoutEffect(() => {
    latestIds.current = rowIds;
    latestEmpty.current = emptyTarget;
  });

  useLayoutEffect(() => {
    const target = pending.current;
    if (!target || rowIds.includes(target.id)) return;
    pending.current = null;
    for (const id of target.neighbors) {
      const element = triggers.current.get(id);
      if (element && rowIds.includes(id)) {
        element.focus();
        return;
      }
    }
    latestEmpty.current()?.focus();
  }, [rowIds]);

  const register = useCallback(
    (id: string) => (element: HTMLButtonElement | null) => {
      if (element) triggers.current.set(id, element);
      else triggers.current.delete(id);
    },
    [],
  );

  const expectRemoval = useCallback((id: string) => {
    const ids = latestIds.current;
    const index = ids.indexOf(id);
    const next = ids[index + 1];
    const previous = index > 0 ? ids[index - 1] : undefined;
    pending.current = {
      id,
      neighbors: [next, previous].filter((value): value is string => value !== undefined),
    };
  }, []);

  const cancelRemoval = useCallback((id: string) => {
    if (pending.current?.id === id) pending.current = null;
  }, []);

  return { register, expectRemoval, cancelRemoval };
}
