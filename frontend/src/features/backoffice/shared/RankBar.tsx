import type { ReactNode } from 'react';
import { rankPercent } from './rank-percent';

/**
 * Fila de un ranking (D6 de `restyle-admin-shell-and-components`): una barra en `--t-accent-tint`
 * detrás del contenido y la cifra siempre como texto, así la barra es solo un refuerzo visual.
 * Va dentro de una lista (`<li>`).
 */
export function RankBar({
  value,
  max,
  children,
}: {
  value: number;
  max: number;
  /** Lo que se lee en la fila: el nombre y sus enlaces. */
  children: ReactNode;
}) {
  return (
    <li className="relative flex items-center gap-3 overflow-hidden rounded-theme-sm px-2 py-1">
      <span
        aria-hidden
        data-testid="rank-bar"
        className="absolute inset-y-0 left-0 bg-brand-tint"
        style={{ width: `${rankPercent(value, max)}%` }}
      />
      <div className="relative flex min-w-0 flex-1 items-center gap-3">{children}</div>
      <span className="relative w-10 text-right text-sm font-semibold tabular-nums">{value}</span>
    </li>
  );
}
