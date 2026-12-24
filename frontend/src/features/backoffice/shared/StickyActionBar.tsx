import { Save } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/shared/components/ui/button';
import { useRegisterActionBar } from './use-action-bar-inset';

export interface StickyActionBarProps {
  dirty: boolean;
  saving: boolean;
  /** «Guardar portada», «Guardar». */
  saveLabel: string;
  /** Sin `onSave`, el botón es `type="submit"` del formulario que contiene la barra (o de `formId`). */
  onSave?: () => void;
  /** Para usarla fuera del `<form>`. */
  formId?: string;
  /** Acción secundaria, a la izquierda de Guardar. */
  secondary?: ReactNode;
  /** Por defecto «Cambios sin guardar» mientras `dirty`. */
  statusText?: string;
}

/**
 * Barra de acciones fija al pie del contenido (D5 de `add-admin-ui-kit`): el estado va en
 * `role="status"` y **Guardar** queda deshabilitado sin cambios o mientras guarda. Mientras está
 * montada, los avisos suben para no taparla (D6). El alto, `--admin-action-bar-h` (4 rem), es una
 * constante de diseño que define `AdminShell` y no un token del tema.
 */
export function StickyActionBar({
  dirty,
  saving,
  saveLabel,
  onSave,
  formId,
  secondary,
  statusText = 'Cambios sin guardar',
}: StickyActionBarProps) {
  useRegisterActionBar();
  return (
    <div className="sticky bottom-0 z-30 flex h-(--admin-action-bar-h) items-center justify-between gap-3 border-t border-border bg-card px-4">
      <p role="status" className="text-sm text-text-dim">
        {dirty ? statusText : ''}
      </p>
      <div className="flex items-center gap-2">
        {secondary}
        <Button
          type={onSave ? 'button' : 'submit'}
          form={formId}
          onClick={onSave}
          disabled={!dirty || saving}
        >
          <Save aria-hidden />
          {saving ? 'Guardando…' : saveLabel}
        </Button>
      </div>
    </div>
  );
}
