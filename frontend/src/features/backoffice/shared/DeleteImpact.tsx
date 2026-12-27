import type { ReactNode } from 'react';
import { Button } from '@/shared/components/ui/button';
import { ConfirmDialog } from './ConfirmDialog';
import type { DeleteImpactKind } from './delete-impact';
import { useDeleteImpact, type DeleteImpactState } from './use-delete-impact';

/**
 * Bloque de impacto del borrado (D2 y D3 de `add-safe-delete-with-impact`): región
 * `aria-live="polite"` para que el cambio de «Buscando…» a las líneas se anuncie.
 */
export function DeleteImpact({ state }: { state: DeleteImpactState }) {
  return (
    <div aria-live="polite" className="flex flex-col gap-1">
      {state.status === 'loading' && <p>Buscando qué perfiles curados lo usan…</p>}
      {state.status === 'error' && (
        <div className="flex flex-wrap items-center gap-2">
          <p>No se pudo comprobar qué perfiles curados lo usan.</p>
          <Button type="button" variant="outline" size="sm" onClick={state.retry}>
            Reintentar
          </Button>
        </div>
      )}
      {state.status === 'ready' && state.lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}

interface DeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** Qué ids se cruzan con los perfiles; sin él (perfiles curados) no hay bloque de impacto. */
  impact?: { kind: DeleteImpactKind; ids: readonly string[] };
  /** Detalle propio de la pantalla, debajo del impacto. */
  details?: ReactNode;
  confirmLabel?: string;
  confirmDisabled?: boolean;
  /** «Ocultar en su lugar» o «Archivar en su lugar». */
  secondaryAction?: { label: string; onSelect: () => void; disabled?: boolean };
  onConfirm: () => void;
}

/**
 * Confirmación de borrado controlada, con el impacto en los perfiles curados. La consulta de los
 * perfiles solo está activa con el diálogo abierto; sin datos todavía, **Borrar** espera, y si la
 * lectura falla se avisa sin bloquearlo (el borrado no depende de una lectura).
 */
export function DeleteDialog({
  open,
  onOpenChange,
  title,
  description,
  impact,
  details,
  confirmLabel,
  confirmDisabled = false,
  secondaryAction,
  onConfirm,
}: DeleteDialogProps) {
  const state = useDeleteImpact({
    ids: impact?.ids ?? [],
    kind: impact?.kind ?? 'experience',
    enabled: open && impact !== undefined,
  });
  const hasDetails = impact !== undefined || details !== undefined;
  return (
    <ConfirmDialog
      tone="destructive"
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      confirmDisabled={confirmDisabled || (impact !== undefined && state.status === 'loading')}
      secondaryAction={secondaryAction}
      onConfirm={onConfirm}
      details={
        hasDetails ? (
          <>
            {impact && <DeleteImpact state={state} />}
            {details}
          </>
        ) : undefined
      }
    />
  );
}
