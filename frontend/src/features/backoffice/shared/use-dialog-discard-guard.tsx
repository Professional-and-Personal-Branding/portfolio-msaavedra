import { useCallback, useRef, useState } from 'react';
import type { UnsavedChangesPromptProps } from './UnsavedChangesPrompt';
import { useSaveShortcut } from './use-save-shortcut';
import { useWarnBeforeUnload } from './use-warn-before-unload';

export interface DialogDiscardGuard {
  /** Para `onOpenChange(false)` del `Dialog` y para *Cancelar*: cierra directo o abre el aviso. */
  requestClose: () => void;
  /** Props para `<UnsavedChangesPrompt />`, montado dentro del formulario. */
  promptProps: UnsavedChangesPromptProps;
  /** Para el `<form ref={guard.bindForm}>`: Ctrl/Cmd+S lo envía con `requestSubmit()`, por el mismo camino que el botón. */
  bindForm: (node: HTMLFormElement | null) => void;
}

/**
 * Guardián de un formulario en diálogo (D11): intercepta su propio cierre, sin `useBlocker`.
 * El cierre posterior a un guardado exitoso lo hace el padre y no pasa por aquí.
 *
 * También registra Ctrl/Cmd+S (D4 de `add-builder-action-bar-and-preview-modes`): con cambios y sin
 * `saving`, envía el formulario. `open` es falso solo si el guardián vive siempre montado y el
 * diálogo está cerrado; así el registro sale de la pila y vuelve a atender la pantalla.
 */
export function useDialogDiscardGuard({
  dirty,
  onClose,
  saving = false,
  open = true,
}: {
  dirty: boolean;
  onClose: () => void;
  saving?: boolean;
  open?: boolean;
}): DialogDiscardGuard {
  const [asking, setAsking] = useState(false);
  // Ref de callback (y sin «Ref» en el nombre): el lint de React trata como ref a todo lo que lo lleva.
  const form = useRef<HTMLFormElement | null>(null);
  const bindForm = useCallback((node: HTMLFormElement | null) => {
    form.current = node;
  }, []);
  useWarnBeforeUnload(dirty);
  useSaveShortcut({
    enabled: dirty && !saving,
    onSave: () => form.current?.requestSubmit(),
    active: open,
  });

  return {
    bindForm,
    requestClose: () => {
      if (dirty) setAsking(true);
      else onClose();
    },
    promptProps: {
      open: asking,
      onStay: () => setAsking(false),
      onLeave: () => {
        setAsking(false);
        onClose();
      },
      leaveLabel: 'Descartar',
      description: 'Si lo cerrás ahora, se descartan los cambios de este formulario.',
    },
  };
}
