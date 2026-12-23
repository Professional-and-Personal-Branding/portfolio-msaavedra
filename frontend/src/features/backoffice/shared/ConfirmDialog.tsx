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
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction variant={destructive ? 'destructive' : 'default'} onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
