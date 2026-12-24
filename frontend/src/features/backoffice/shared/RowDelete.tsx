import { useState, type ReactNode } from 'react';
import { DeleteDialog } from './DeleteImpact';
import type { DeleteImpactKind } from './delete-impact';
import { RowActionsMenu, type RowMenuItem } from './RowActionsMenu';
import type { RowFocus } from './use-row-focus-after-removal';

interface HideInstead {
  /** Si el ítem ya está oculto no se ofrece y la descripción lo dice. */
  visible: boolean;
  /** Oculta el ítem con la mutación de visibilidad del change 6; nunca borra. */
  onHide: () => void;
  /** El ocultado saca la fila de la lista (p. ej. el filtro *Visibles*): el foco pasa a la vecina. */
  leavesList?: boolean;
}

interface RowDeleteProps {
  rowId: string;
  /** Nombre para «Más acciones de <nombre>». */
  name: string;
  focus: RowFocus;
  title: string;
  description: string;
  impact?: { kind: DeleteImpactKind; ids: readonly string[] };
  confirmLabel?: string;
  hide?: HideInstead;
  /** Alternativa propia (p. ej. «Archivar en su lugar»); gana sobre `hide`. */
  secondary?: { label: string; onSelect: () => void; leavesList?: boolean };
  /** Detalle propio debajo de la descripción (se monta solo con el diálogo abierto). */
  details?: ReactNode;
  /** Borrado en vuelo para esta fila: deshabilita el ítem **Borrar**. */
  deleting?: boolean;
  onConfirm: () => void;
  /** Acciones del menú antes de **Borrar**. */
  items?: readonly RowMenuItem[];
  /** Diálogos propios de esas acciones (se montan junto al menú). */
  children?: ReactNode;
  /** Disparador chico y sin borde, para las skills en chip. */
  compact?: boolean;
}

/**
 * Menú «Más» de una fila más su confirmación de borrado con impacto (D4, D5, D8 y D9 de
 * `add-safe-delete-with-impact`). El estado del diálogo vive en la fila: la consulta de perfiles
 * solo corre mientras está abierto.
 */
export function RowDelete({
  rowId,
  name,
  focus,
  title,
  description,
  impact,
  confirmLabel,
  hide,
  secondary,
  details,
  deleting = false,
  onConfirm,
  items,
  children,
  compact,
}: RowDeleteProps) {
  const [open, setOpen] = useState(false);
  const offerHide = hide !== undefined && hide.visible;
  const alreadyHidden = hide !== undefined && !hide.visible;
  const alternative = offerHide
    ? { label: 'Ocultar en su lugar', onSelect: hide.onHide, leavesList: hide.leavesList }
    : secondary;
  return (
    <>
      <RowActionsMenu
        name={name}
        items={items}
        compact={compact}
        triggerRef={focus.register(rowId)}
        deleteDisabled={deleting}
        onDelete={() => setOpen(true)}
      />
      {children}
      <DeleteDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={
          alreadyHidden ? `${description} Ya está oculto en el portafolio.` : description
        }
        impact={impact}
        confirmLabel={confirmLabel}
        details={details}
        secondaryAction={
          alternative && {
            label: alternative.label,
            onSelect: () => {
              if (alternative.leavesList) focus.expectRemoval(rowId);
              alternative.onSelect();
            },
          }
        }
        onConfirm={() => {
          focus.expectRemoval(rowId);
          onConfirm();
        }}
      />
    </>
  );
}
