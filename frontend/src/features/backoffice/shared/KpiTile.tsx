import type { LucideIcon } from 'lucide-react';

/**
 * Indicador del Dashboard (D5 y D6 de `restyle-admin-shell-and-components`): cifra en color sólido
 * y tabular (sin degradado como estado), su etiqueta y, si hay, una nota (la comparación con el
 * período anterior).
 */
export function KpiTile({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  /** Línea de texto bajo la etiqueta. */
  note?: string;
}) {
  return (
    <div className="surface flex items-center gap-4 p-card">
      <span className="grid size-10 shrink-0 place-items-center rounded-theme-sm bg-bg-soft text-brand-ink">
        <Icon className="size-5" aria-hidden />
      </span>
      <div>
        <p className="text-2xl font-extrabold text-text tabular-nums">{value}</p>
        <p className="text-xs text-text-dim">{label}</p>
        {note && <p className="mt-0.5 text-xs text-text-muted">{note}</p>}
      </div>
    </div>
  );
}
