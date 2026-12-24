import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  SaveShortcutContext,
  type SaveShortcutEntry,
  type SaveShortcutRegistry,
} from './use-save-shortcut';

type Entry = { current: SaveShortcutEntry };

/**
 * Atajo de guardado del panel (D3 de `add-builder-action-bar-and-preview-modes`): una sola
 * escucha de `keydown` y una pila de registros. Con la pila vacía no intercepta nada; con al
 * menos un registro cancela siempre el «Guardar como» del navegador y deja que guarde solo el
 * último montado, y solo si está habilitado.
 */
export function SaveShortcutProvider({ children }: { children: ReactNode }) {
  const stack = useRef<Entry[]>([]);

  const register = useCallback<SaveShortcutRegistry['register']>((entry) => {
    stack.current.push(entry);
    return () => {
      stack.current = stack.current.filter((candidate) => candidate !== entry);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 's') return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const top = stack.current.at(-1);
      if (!top) return; // pantalla sin atajo: el navegador sigue siendo el dueño de la tecla
      event.preventDefault();
      if (event.repeat || event.isComposing) return;
      // Una confirmación abierta (p. ej. «Tenés cambios sin guardar») atrapa el foco: ahí no se guarda.
      if (event.target instanceof Element && event.target.closest('[role="alertdialog"]')) return;
      if (top.current.enabled) top.current.onSave();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const value = useMemo<SaveShortcutRegistry>(() => ({ register }), [register]);
  return <SaveShortcutContext.Provider value={value}>{children}</SaveShortcutContext.Provider>;
}
