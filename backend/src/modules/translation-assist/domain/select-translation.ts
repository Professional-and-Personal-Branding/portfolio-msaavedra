import {
  judgeCandidate,
  normalizeSpaces,
  TranslationChecks,
  TranslationValue,
} from './translation-judge';

export const TRANSLATION_OUTCOMES = ['none', 'single', 'agree', 'winner', 'tie'] as const;
export type TranslationOutcome = (typeof TRANSLATION_OUTCOMES)[number];

/** Lo que devolvió una muestra para un campo (`undefined` si no devolvió nada o la muestra falló). */
export interface SampleCandidate {
  readonly sample: 1 | 2;
  readonly value: TranslationValue | undefined;
}

export interface JudgedCandidate {
  readonly sample: 1 | 2;
  readonly value: TranslationValue;
  readonly checks: TranslationChecks;
  readonly selected: boolean;
}

export interface TranslationSelection {
  readonly outcome: TranslationOutcome;
  /** Las candidatas presentes, con la muestra 1 primero. Vacío con `none`. */
  readonly candidates: JudgedCandidate[];
}

/** Puntaje en orden lexicográfico: `present`, `figures`, `terms`, `shape` (D8). */
function score(checks: TranslationChecks): number[] {
  return [checks.present, checks.figures, checks.terms, checks.shape].map((check) =>
    check.ok ? 1 : 0,
  );
}

/** Compara dos puntajes: positivo si gana `a`, negativo si gana `b`, 0 si empatan. */
function compare(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

/**
 * Elige la propuesta de un campo entre las dos muestras (D8): `none` sin candidatas presentes,
 * `single` con una, `agree` si las dos son iguales tras normalizar espacios, `winner` si una supera
 * a la otra y `tie` si empatan con textos distintos (se muestran las dos). Una ganadora que falla un
 * chequeo se devuelve igual, con su aviso: el juez señala y no oculta.
 */
export function selectTranslation(
  source: TranslationValue,
  samples: readonly SampleCandidate[],
  protectedTerms: readonly string[],
): TranslationSelection {
  const judged = [...samples]
    .sort((a, b) => a.sample - b.sample)
    .map((candidate) => ({
      sample: candidate.sample,
      value: candidate.value,
      checks: judgeCandidate(source, candidate.value, protectedTerms),
    }))
    .filter(
      (entry): entry is { sample: 1 | 2; value: TranslationValue; checks: TranslationChecks } =>
        entry.checks.present.ok && entry.value !== undefined,
    );

  const build = (selectedSamples: readonly number[]): JudgedCandidate[] =>
    judged.map((entry) => ({ ...entry, selected: selectedSamples.includes(entry.sample) }));

  if (judged.length === 0) return { outcome: 'none', candidates: [] };
  if (judged.length === 1) return { outcome: 'single', candidates: build([judged[0].sample]) };

  const [first, second] = judged;
  if (normalizeSpaces(first.value) === normalizeSpaces(second.value)) {
    return { outcome: 'agree', candidates: build([first.sample]) };
  }
  const order = compare(score(first.checks), score(second.checks));
  if (order > 0) return { outcome: 'winner', candidates: build([first.sample]) };
  if (order < 0) return { outcome: 'winner', candidates: build([second.sample]) };
  return { outcome: 'tie', candidates: build([first.sample, second.sample]) };
}
