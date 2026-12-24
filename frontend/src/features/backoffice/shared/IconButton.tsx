import { forwardRef, type ComponentProps } from 'react';
import { Button } from '@/shared/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip';

export type IconButtonProps = Omit<ComponentProps<typeof Button>, 'size' | 'aria-label'> & {
  /** Nombre accesible del botón y texto del Tooltip. */
  label: string;
  size?: 'icon' | 'icon-sm' | 'icon-xs' | 'icon-lg';
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
};

/**
 * Botón de solo ícono del panel (D2 de `add-admin-ui-kit`): el `label` es su nombre accesible y
 * se muestra en un Tooltip al recibir foco con el teclado o el puntero. Sirve como disparador
 * de un diálogo o un menú (`asChild` del padre) y, con `asChild` propio, como enlace.
 * Requiere el proveedor de tooltips que monta `BackofficeApp`.
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, size = 'icon-sm', tooltipSide = 'top', ...props },
  ref,
) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button ref={ref} size={size} aria-label={label} {...props} />
      </TooltipTrigger>
      <TooltipContent side={tooltipSide}>{label}</TooltipContent>
    </Tooltip>
  );
});
