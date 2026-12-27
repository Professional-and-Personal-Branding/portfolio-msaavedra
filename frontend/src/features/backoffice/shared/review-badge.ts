import { formatCount } from '@/shared/i18n/plural';
import type { CvSeverity } from './admin-types';

/** Lo que el contador de Revisión muestra: el número, su tono y el complemento del nombre accesible. */
export interface ReviewBadge {
  /** Errores más avisos: las sugerencias no suman. */
  readonly count: number;
  /** `danger` si hay algún error; `brand-2` si solo hay avisos. */
  readonly tone: 'danger' | 'brand-2';
  /** «, 2 errores y 3 avisos»: se concatena a «Revisión» para el nombre accesible. */
  readonly description: string;
}

/**
 * Contador de pendientes de Revisión (D12 de `add-curated-profile-health`): errores más avisos.
 * Las sugerencias suelen ser legítimas y no suman; con 0 no hay nada que mostrar.
 */
export function reviewBadge(
  summary: Pick<Record<CvSeverity, number>, 'error' | 'warning'>,
): ReviewBadge | null {
  const { error, warning } = summary;
  if (error + warning === 0) return null;
  const errors = formatCount(error, { one: 'error', other: 'errores' });
  const warnings = formatCount(warning, { one: 'aviso', other: 'avisos' });
  const description =
    error > 0 && warning > 0 ? `${errors} y ${warnings}` : error > 0 ? errors : warnings;
  return {
    count: error + warning,
    tone: error > 0 ? 'danger' : 'brand-2',
    description: `, ${description}`,
  };
}
