import { containsTerm } from './protected-terms';

/** El original o la candidata: un texto, o una lista de ítems (`highlights`). */
export type TranslationValue = string | string[];

/** Resultado de un chequeo: `detail` y `extra` nombran lo que falla; vacíos si pasa. */
export interface TranslationCheck {
  readonly ok: boolean;
  /** Lo del original que la candidata perdió (cifras o términos), o el motivo de la forma. */
  readonly detail: string[];
  /** Lo que la candidata agrega y el original no tiene (solo cifras). */
  readonly extra: string[];
}

export interface TranslationChecks {
  readonly present: TranslationCheck;
  readonly figures: TranslationCheck;
  readonly terms: TranslationCheck;
  readonly shape: TranslationCheck;
}

/** Desde este largo se exige que la candidata tenga una longitud razonable (D8). */
export const MIN_LENGTH_FOR_RATIO = 20;
export const MIN_LENGTH_RATIO = 0.6;
export const MAX_LENGTH_RATIO = 1.5;

const pass = (): TranslationCheck => ({ ok: true, detail: [], extra: [] });
const failWith = (detail: string[], extra: string[] = []): TranslationCheck => ({
  ok: false,
  detail,
  extra,
});

const asList = (value: TranslationValue): string[] => (typeof value === 'string' ? [value] : value);
const joined = (value: TranslationValue): string => asList(value).join('\n');
const totalLength = (value: TranslationValue): number =>
  asList(value).reduce((sum, item) => sum + item.trim().length, 0);

/** Texto normalizado para comparar dos candidatas: sin espacios de más. */
export function normalizeSpaces(value: TranslationValue): string {
  return asList(value)
    .map((item) => item.replace(/\s+/g, ' ').trim())
    .join('\n');
}

/**
 * Secuencias de dígitos del texto, sin los separadores entre dígitos (`.`, `,`, espacio y espacio
 * fino): «1.500» y «1,500» cuentan igual, y «1,5» y «1.5» también.
 */
export function digitSequences(text: string): string[] {
  const collapsed = text.replace(/(?<=\d)[.,\u0020\u00A0\u2009\u202F](?=\d)/g, '');
  return collapsed.match(/\d+/g) ?? [];
}

function present(
  candidate: TranslationValue | undefined,
  source: TranslationValue,
): TranslationCheck {
  if (candidate === undefined) return failWith(['sin-candidata']);
  if (typeof candidate !== typeof source) return failWith(['tipo-distinto']);
  if (typeof candidate === 'string') {
    return candidate.trim() === '' ? failWith(['vacia']) : pass();
  }
  if (candidate.length === 0) return failWith(['vacia']);
  return candidate.some((item) => item.trim() === '') ? failWith(['item-vacio']) : pass();
}

function figures(source: TranslationValue, candidate: TranslationValue): TranslationCheck {
  const remaining = digitSequences(joined(candidate));
  const missing: string[] = [];
  for (const figure of digitSequences(joined(source))) {
    const at = remaining.indexOf(figure);
    if (at === -1) missing.push(figure);
    else remaining.splice(at, 1);
  }
  return missing.length === 0 && remaining.length === 0 ? pass() : failWith(missing, remaining);
}

function terms(candidate: TranslationValue, protectedTerms: readonly string[]): TranslationCheck {
  const text = joined(candidate);
  const missing = protectedTerms.filter((term) => !containsTerm(text, term));
  return missing.length === 0 ? pass() : failWith(missing);
}

function lengthInRange(source: TranslationValue, candidate: TranslationValue): boolean {
  const original = totalLength(source);
  if (original < MIN_LENGTH_FOR_RATIO) return true;
  const ratio = totalLength(candidate) / original;
  return ratio >= MIN_LENGTH_RATIO && ratio <= MAX_LENGTH_RATIO;
}

function shape(source: TranslationValue, candidate: TranslationValue): TranslationCheck {
  const problems: string[] = [];
  if (typeof source !== 'string' && typeof candidate !== 'string') {
    if (source.length !== candidate.length) problems.push('count');
  }
  if (!lengthInRange(source, candidate)) problems.push('length');
  return problems.length === 0 ? pass() : failWith(problems);
}

/**
 * Juez determinístico de una candidata (D8): cuatro chequeos que no llaman a ningún modelo.
 * - `present`: hay candidata, no está vacía y, en una lista, ningún ítem lo está.
 * - `figures`: mismo multiconjunto de cifras que el original, sin contar los separadores.
 * - `terms`: conserva cada término protegido del original.
 * - `shape`: largo entre 0,6 y 1,5 veces el original (desde 20 caracteres) y, en una lista, la
 *   misma cantidad de ítems.
 * Si la candidata no está presente, los demás chequeos no se evalúan y quedan en `ok: false`.
 */
export function judgeCandidate(
  source: TranslationValue,
  candidate: TranslationValue | undefined,
  protectedTerms: readonly string[],
): TranslationChecks {
  const isPresent = present(candidate, source);
  if (!isPresent.ok || candidate === undefined) {
    const notEvaluated = failWith(['sin-evaluar']);
    return { present: isPresent, figures: notEvaluated, terms: notEvaluated, shape: notEvaluated };
  }
  return {
    present: isPresent,
    figures: figures(source, candidate),
    terms: terms(candidate, protectedTerms),
    shape: shape(source, candidate),
  };
}
