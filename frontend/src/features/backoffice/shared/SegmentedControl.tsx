import { useId } from 'react';
import { cn } from '@/shared/lib/utils';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  /** Nombre accesible del grupo («Mostrar», «Modo», «Papel»). */
  legend: string;
  /** Muestra además un rótulo visible; la leyenda del grupo es siempre para lectores de pantalla. */
  showLegend?: boolean;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Conmutador de una opción entre pocas (D9 de `add-builder-action-bar-and-preview-modes`): un
 * `fieldset` con radios nativos, así que las flechas, Tab y el anuncio «1 de 3» salen del
 * navegador. El radio es `sr-only` y la etiqueta, con `peer-checked`, hace de botón segmentado.
 */
export function SegmentedControl<T extends string>({
  legend,
  showLegend = false,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const name = useId();
  return (
    <fieldset className={cn('flex min-w-0 items-center gap-2', className)}>
      <legend className="sr-only">{legend}</legend>
      {showLegend && (
        <span aria-hidden className="text-xs text-text-dim">
          {legend}:
        </span>
      )}
      <div className="inline-flex rounded-theme-sm border border-border bg-bg-soft p-0.5">
        {options.map((option) => (
          <div key={option.value} className="relative">
            <input
              type="radio"
              name={name}
              id={`${name}-${option.value}`}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <label
              htmlFor={`${name}-${option.value}`}
              className="block cursor-pointer rounded-sm px-2.5 py-1 text-xs font-medium text-text-muted transition-colors duration-150 motion-reduce:transition-none peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring hover:text-text peer-checked:hover:text-primary-foreground"
            >
              {option.label}
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
