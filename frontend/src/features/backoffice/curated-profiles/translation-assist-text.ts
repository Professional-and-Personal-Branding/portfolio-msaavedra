import type { components } from '@/shared/types/api';

type Schemas = components['schemas'];
export type TranslationEstimate = Schemas['TranslationEstimateResponse'];
export type TranslationProposal = Schemas['TranslationProposalResponse'];
export type TranslationProposalItem = Schemas['TranslationProposalItemResponse'];
export type TranslationCandidate = Schemas['TranslationCandidateResponse'];
export type TranslationSkipReason = Schemas['TranslationSkipReason'];
export type TranslationSampleRun = Schemas['TranslationSampleRunResponse'];

/** Cuántos faltantes se proponen por vez (el servidor rechaza más de 25). */
export const MAX_TRANSLATION_ITEMS = 25;

/** Textos literales de la traducción asistida (D14 y D15): los usa también el manual. */
export const TRANSLATION_TEXT = {
  button: 'Proponer traducción',
  dirty: 'Guardá los cambios para proponer traducciones',
  free: 'Sin costo: estas propuestas ya están guardadas',
  worstCase: 'Es el peor caso: lo que se cobra suele ser bastante menos.',
  noFit: 'No alcanza el tope del mes',
  capReached: 'Se alcanzó el tope de IA del mes',
  applied: 'Aplicado',
  noProposal: 'No hubo propuesta para este campo',
  firstOnly: 'Se proponen los primeros 25; aplicá y volvé a pedir el resto.',
} as const;

/** USD con cuatro decimales y coma: 0.0102 -> «0,0102». */
export function usd4(value: number): string {
  return value.toFixed(4).replace('.', ',');
}

/** «Hasta 0,0102 USD por 2 muestras». */
export function maxCostLine(maxUsd: number): string {
  return `Hasta ${usd4(maxUsd)} USD por 2 muestras`;
}

export function remainingLine(remainingUsd: number): string {
  return `Quedan ${usd4(remainingUsd)} USD del tope del mes`;
}

export const SKIP_REASON_TEXT: Readonly<Record<TranslationSkipReason, string>> = {
  'not-found': 'ya no existe',
  'not-missing': 'ya tiene inglés',
  'no-source': 'el español está vacío',
  'legacy-plain': 'es un dato plano anterior: editalo desde su pantalla',
};

/** Cifras de un texto sin los separadores entre dígitos (igual criterio que el juez del servidor). */
export function figuresOf(value: string | string[]): string[] {
  const text = (Array.isArray(value) ? value.join('\n') : value).replace(
    /(?<=\d)[.,\u0020\u00A0\u2009\u202F](?=\d)/g,
    '',
  );
  return text.match(/\d+/g) ?? [];
}

function joinY(values: string[]): string {
  if (values.length <= 1) return values.join('');
  return `${values.slice(0, -1).join(', ')} y ${values[values.length - 1]}`;
}

/**
 * Avisos del juez de una candidata como texto (D15): nunca solo color. Salen de los chequeos que
 * calculó el servidor; el cliente solo los redacta.
 */
export function judgeWarnings(
  source: string | string[],
  candidate: TranslationCandidate,
): string[] {
  const { checks } = candidate;
  const warnings: string[] = [];
  if (!checks.present.ok) warnings.push('La propuesta viene vacía');
  if (checks.present.ok && !checks.figures.ok) {
    const figures = [...new Set(figuresOf(source))];
    warnings.push(`Revisá las cifras: el original tiene ${joinY(figures)}`);
  }
  if (checks.present.ok && !checks.terms.ok) {
    warnings.push(`Falta el término: ${checks.terms.detail.join(', ')}`);
  }
  if (checks.present.ok && !checks.shape.ok) {
    if (checks.shape.detail.includes('count')) {
      warnings.push('La lista no tiene la misma cantidad de ítems');
    }
    if (checks.shape.detail.includes('length')) {
      warnings.push('El largo es muy distinto del original');
    }
  }
  return warnings;
}

/** Motivo legible de una muestra que no salió: «Una sola muestra: …». */
export function sampleFailureLine(sample: TranslationSampleRun): string | null {
  if (sample.status === 'SUCCEEDED' || sample.status === 'CACHED') return null;
  const reason = sample.failureMessage ?? sample.failureKind ?? sample.status;
  return `Una sola muestra: ${reason}`;
}
