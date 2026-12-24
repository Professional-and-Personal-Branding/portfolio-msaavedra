import { createContext, useContext, useEffect, useRef } from 'react';

/** Lo que un registro le dice al proveedor: se lee en cada pulsación, no al registrarse. */
export interface SaveShortcutEntry {
  enabled: boolean;
  onSave: () => void;
}

export interface SaveShortcutRegistry {
  /** Apila `entry` y devuelve cómo quitarlo. */
  register: (entry: { current: SaveShortcutEntry }) => () => void;
}

export const SaveShortcutContext = createContext<SaveShortcutRegistry | null>(null);

export interface UseSaveShortcutOptions {
  /** Con cambios y sin guardar en curso. Falso: el atajo se atiende (y cancela el «Guardar como») sin guardar. */
  enabled: boolean;
  onSave: () => void;
  /**
   * Si el registro existe. Un diálogo cuyo formulario se monta solo abierto lo deja en `true`;
   * uno cuyo guardián vive siempre montado pasa si el diálogo está abierto, para que al cerrarlo
   * vuelva a atender la pantalla de abajo.
   */
  active?: boolean;
}

/**
 * Ctrl/Cmd+S del panel (D3 de `add-builder-action-bar-and-preview-modes`): apila un registro y
 * lo atiende solo el último montado. Sin proveedor no hace nada.
 */
export function useSaveShortcut({ enabled, onSave, active = true }: UseSaveShortcutOptions): void {
  const registry = useContext(SaveShortcutContext);
  const register = registry?.register;
  const entry = useRef<SaveShortcutEntry>({ enabled, onSave });

  // `enabled` y `onSave` se leen de la ref: el registro no se rehace en cada render.
  useEffect(() => {
    entry.current = { enabled, onSave };
  });

  useEffect(() => {
    if (!register || !active) return undefined;
    return register(entry);
  }, [register, active]);
}
