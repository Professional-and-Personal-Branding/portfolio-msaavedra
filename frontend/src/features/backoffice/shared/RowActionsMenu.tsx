import { MoreHorizontal, Trash2, type LucideIcon } from 'lucide-react';
import { useCallback, useRef } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { IconButton } from './IconButton';

export interface RowMenuItem {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  disabled?: boolean;
}

interface RowActionsMenuProps {
  /** Nombre de la fila: da «Más acciones de <nombre>». */
  name: string;
  /** Acciones antes de **Borrar** (p. ej. **Duplicar** en Perfiles). */
  items?: readonly RowMenuItem[];
  /** Abre la confirmación de borrado; el menú ya se cerró cuando se llama. */
  onDelete: () => void;
  /** Con un borrado en vuelo para la fila. */
  deleteDisabled?: boolean;
  /** Para que la pantalla pueda llevarle el foco (D9). */
  triggerRef?: (element: HTMLButtonElement | null) => void;
  /** Disparador chico y sin borde, para las skills en chip. */
  compact?: boolean;
}

/**
 * Menú «Más acciones de <nombre>» de las filas (D8 de `add-safe-delete-with-impact`): agrupa
 * **Borrar** (último, separado, con el color de peligro de contraste AA) y, en Perfiles, también
 * **Duplicar**. Cada acción abre su confirmación recién cuando el menú terminó de cerrarse, con el
 * foco devuelto antes a «Más»: así el diálogo recuerda a «Más» como su opener y Radix no pelea
 * por el foco.
 */
export function RowActionsMenu({
  name,
  items = [],
  onDelete,
  deleteDisabled = false,
  triggerRef,
  compact = false,
}: RowActionsMenuProps) {
  const trigger = useRef<HTMLButtonElement | null>(null);
  const queued = useRef<(() => void) | null>(null);
  const setTrigger = useCallback(
    (element: HTMLButtonElement | null) => {
      trigger.current = element;
      triggerRef?.(element);
    },
    [triggerRef],
  );

  return (
    // No modal: un menú abierto no es `aria-modal`, así que con `modal` Radix marcaría toda la
    // pantalla `aria-hidden` con controles enfocables adentro y axe lo cuenta como `aria-hidden-focus`.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <IconButton
          ref={setTrigger}
          variant={compact ? 'ghost' : 'outline'}
          size={compact ? 'icon-xs' : 'icon-sm'}
          label={`Más acciones de ${name}`}
        >
          <MoreHorizontal aria-hidden />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={(event) => {
          const action = queued.current;
          if (!action) return;
          queued.current = null;
          event.preventDefault();
          trigger.current?.focus();
          action();
        }}
      >
        {items.map((item) => (
          <DropdownMenuItem
            key={item.label}
            disabled={item.disabled}
            onSelect={() => {
              queued.current = item.onSelect;
            }}
          >
            <item.icon aria-hidden />
            {item.label}
          </DropdownMenuItem>
        ))}
        {items.length > 0 && <DropdownMenuSeparator />}
        <DropdownMenuItem
          disabled={deleteDisabled}
          className="text-danger-ink"
          onSelect={() => {
            queued.current = onDelete;
          }}
        >
          <Trash2 aria-hidden className="text-danger-ink" />
          Borrar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
