import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/components/ui/alert-dialog';

type ConfirmDialogBase = {
  /** Disparador propio (modo no controlado). Omitir cuando se controla con `open`. */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description: string;
  cancelLabel?: string;
  onConfirm: () => void;
  /** Contenido debajo de la descripción, dentro de lo que se lee al abrir (D4 de `add-safe-delete-with-impact`). */
  details?: ReactNode;
  /** Botón neutro entre **Cancelar** y confirmar: cierra el diálogo y corre `onSelect`, nunca confirma. */
  secondaryAction?: { label: string; onSelect: () => void; disabled?: boolean };
  /** Confirmar no responde (ni clic ni Enter) mientras el diálogo espera un dato. */
  confirmDisabled?: boolean;
};

/**
 * `tone` es obligatorio (D4 de `add-admin-ui-kit`): el compilador obliga a clasificar cada
 * confirmación. `destructive` borra, revoca o descarta algo que no se recupera desde el panel;
 * `neutral` es cualquier otra y exige su etiqueta, para que no herede un «Borrar».
 */
export type ConfirmDialogProps = ConfirmDialogBase &
  ({ tone: 'destructive'; confirmLabel?: string } | { tone: 'neutral'; confirmLabel: string });

/**
 * Confirmación explícita (spec `admin-backoffice-shell` § Confirmaciones con tono). El foco
 * inicial queda en **Cancelar** (comportamiento de Radix) en los dos tonos.
 */
export function ConfirmDialog({
  trigger,
  open,
  onOpenChange,
  title,
  description,
  cancelLabel = 'Cancelar',
  onConfirm,
  details,
  secondaryAction,
  confirmDisabled = false,
  ...rest
}: ConfirmDialogProps) {
  const destructive = rest.tone === 'destructive';
  const confirmLabel = rest.confirmLabel ?? 'Borrar';
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {destructive && (
              <TriangleAlert
                aria-hidden
                className="mr-2 inline size-5 align-text-bottom text-danger-ink"
              />
            )}
            {title}
          </AlertDialogTitle>
          {details === undefined ? (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          ) : (
            // El detalle entra en la descripción enlazada por `aria-describedby`: se lee al abrir.
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-2">
                <p>{description}</p>
                {details}
              </div>
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          {secondaryAction && (
            <AlertDialogAction
              variant="outline"
              disabled={secondaryAction.disabled}
              onClick={secondaryAction.onSelect}
            >
              {secondaryAction.label}
            </AlertDialogAction>
          )}
          <AlertDialogAction
            variant={destructive ? 'destructive' : 'default'}
            disabled={confirmDisabled}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
