import { Switch } from '@/shared/components/ui/switch';

interface VisibilitySwitchProps {
  /** Nombre del ítem: la empresa, el título, el nombre del proyecto, del repositorio, la plataforma. */
  name: string;
  visible: boolean;
  disabled?: boolean;
  onChange: (visible: boolean) => void;
  /** Para que la pantalla pueda llevarle el foco (p. ej. al salir una fila del filtro). */
  switchRef?: (element: HTMLButtonElement | null) => void;
}

/** Switch «Visible en el portafolio: <nombre>» de cada fila (D4 de `add-inline-visibility-and-reorder`). */
export function VisibilitySwitch({
  name,
  visible,
  disabled = false,
  onChange,
  switchRef,
}: VisibilitySwitchProps) {
  return (
    <span className="inline-flex items-center gap-2">
      <Switch
        ref={switchRef}
        checked={visible}
        disabled={disabled}
        onCheckedChange={onChange}
        aria-label={`Visible en el portafolio: ${name}`}
      />
      <span aria-hidden className="hidden text-xs text-text-muted md:inline">
        Visible
      </span>
    </span>
  );
}
