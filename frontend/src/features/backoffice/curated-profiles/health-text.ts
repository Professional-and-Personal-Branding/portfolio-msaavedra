import { CheckCircle2, TriangleAlert, XCircle, type LucideIcon } from 'lucide-react';
import { formatCount } from '@/shared/i18n/plural';
import type { StatusTone } from '../shared/StatusBadge';
import type { CuratedProfileHealthLevel } from '../shared/admin-types';

/** Nivel visible del semáforo: el archivado no se pinta (no se resuelve ni se revisa). */
export type VisibleHealthLevel = Exclude<CuratedProfileHealthLevel, 'archived'>;

/** Texto, ícono y tono de cada nivel: el significado va en el texto; ícono y color lo refuerzan. */
export const HEALTH_LEVEL_META: Readonly<
  Record<VisibleHealthLevel, { label: string; icon: LucideIcon; tone: StatusTone }>
> = {
  ok: { label: 'Listo', icon: CheckCircle2, tone: 'success' },
  warning: { label: 'Con avisos', icon: TriangleAlert, tone: 'brand-2' },
  error: { label: 'Con errores', icon: XCircle, tone: 'danger' },
};

/** «2 errores, 1 aviso, 3 sugerencias»; solo las partes que tienen hallazgos. */
export function healthCountsText(summary: {
  error: number;
  warning: number;
  info: number;
}): string {
  const parts = [
    summary.error > 0 ? formatCount(summary.error, { one: 'error', other: 'errores' }) : null,
    summary.warning > 0 ? formatCount(summary.warning, { one: 'aviso', other: 'avisos' }) : null,
    summary.info > 0
      ? formatCount(summary.info, { one: 'sugerencia', other: 'sugerencias' })
      : null,
  ].filter((part): part is string => part !== null);
  return parts.join(', ');
}

/** Nombre accesible del semáforo: «Salud de acme: Con avisos, 1 aviso». */
export function healthAccessibleName(
  slug: string,
  level: VisibleHealthLevel,
  summary: { error: number; warning: number; info: number },
): string {
  const counts = healthCountsText(summary);
  const label = HEALTH_LEVEL_META[level].label;
  return `Salud de ${slug}: ${label}${counts ? `, ${counts}` : ''}`;
}
