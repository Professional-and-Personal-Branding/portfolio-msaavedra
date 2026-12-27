import type { TranslatableEntity, TranslatableKind } from '../domain/translatable-fields';
import type { TranslationOutcome } from '../domain/select-translation';
import type { TranslationChecks, TranslationValue } from '../domain/translation-judge';

export const TARGET_LOCALES = ['en'] as const;
export type TranslationTargetLocale = (typeof TARGET_LOCALES)[number];

/** Cantidad máxima de ítems por petición (D10). */
export const MAX_TRANSLATION_ITEMS = 25;

export const SKIP_REASONS = ['not-found', 'not-missing', 'no-source', 'legacy-plain'] as const;
export type TranslationSkipReason = (typeof SKIP_REASONS)[number];

/** Lo que pide el cliente por ítem: solo la referencia, nunca el texto (D9). */
export interface TranslationRequestItem {
  readonly entity: TranslatableEntity;
  readonly id: string;
  readonly field: string;
}

export interface TranslationItemRef extends TranslationRequestItem {
  readonly kind: TranslatableKind;
  /** `Experiencias · Resumen`. */
  readonly label: string;
  /** `Acme — Tech Lead`, armado en el servidor con los mismos datos que el aviso. */
  readonly name: string;
}

export interface TranslationSkippedItem extends TranslationRequestItem {
  readonly reason: TranslationSkipReason;
}

export interface TranslationEstimateOutput {
  readonly targetLocale: TranslationTargetLocale;
  readonly items: TranslationItemRef[];
  readonly skipped: TranslationSkippedItem[];
  readonly samples: 2;
  /** Cuántas de las dos muestras ya están en caché (0, 1 o 2). */
  readonly cachedSamples: number;
  readonly maxUsd: number;
  readonly remainingUsd: number;
  readonly fits: boolean;
}

export interface TranslationSampleRun {
  readonly sample: 1 | 2;
  readonly aiRunId: string | null;
  /** Estado de la corrida (`SUCCEEDED`, `CACHED`, `FAILED`…) o `BLOCKED` si no llegó a correr. */
  readonly status: string;
  readonly cached: boolean;
  readonly failureKind: string | null;
  readonly failureMessage: string | null;
}

export interface TranslationCandidate {
  readonly sample: 1 | 2;
  readonly value: TranslationValue;
  readonly selected: boolean;
  readonly checks: TranslationChecks;
}

export interface TranslationProposalItem extends TranslationItemRef {
  readonly source: TranslationValue;
  readonly outcome: TranslationOutcome;
  readonly candidates: TranslationCandidate[];
}

export interface TranslationProposalOutput {
  readonly targetLocale: TranslationTargetLocale;
  readonly samples: TranslationSampleRun[];
  readonly items: TranslationProposalItem[];
  readonly skipped: TranslationSkippedItem[];
  readonly costUsd: number;
}
