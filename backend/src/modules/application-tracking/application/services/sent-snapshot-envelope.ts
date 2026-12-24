import { Locale } from '../../../../shared/domain/i18n';
import { ExportedResumeDocument } from '../../../curated-profile/application/ports/curated-profile-resume-exporter';

/** Versión de la forma del sobre: si cambia el mapper JSON Resume, se sube (D12). */
export const SENT_SNAPSHOT_VERSION = 1;

/**
 * Lo que se guarda en `Application.sentSnapshot` (D12): una lista blanca de cinco claves. Nada de
 * la postulación (empresa, puesto, URL, notas), ni del enlace (código), ni el token del perfil.
 */
export interface SentSnapshotEnvelope {
  readonly v: typeof SENT_SNAPSHOT_VERSION;
  readonly locale: Locale;
  readonly curatedProfileId: string;
  readonly slug: string;
  readonly document: ExportedResumeDocument;
}

/** Arma el sobre con exactamente las cinco claves, en este orden. */
export function buildSentSnapshotEnvelope(input: {
  locale: Locale;
  curatedProfileId: string;
  slug: string;
  document: ExportedResumeDocument;
}): SentSnapshotEnvelope {
  return {
    v: SENT_SNAPSHOT_VERSION,
    locale: input.locale,
    curatedProfileId: input.curatedProfileId,
    slug: input.slug,
    document: input.document,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Lee lo guardado con narrowing: un sobre de otra versión o con otra forma es `null` (se trata
 * como ausente). Del documento solo se comprueba que sea un objeto con `basics` y `meta`.
 */
export function parseSentSnapshotEnvelope(raw: unknown): SentSnapshotEnvelope | null {
  if (!isRecord(raw)) return null;
  const { v, locale, curatedProfileId, slug, document } = raw;
  if (v !== SENT_SNAPSHOT_VERSION) return null;
  if (locale !== 'es' && locale !== 'en') return null;
  if (typeof curatedProfileId !== 'string' || typeof slug !== 'string') return null;
  if (!isRecord(document) || !isRecord(document.basics) || !isRecord(document.meta)) return null;
  return {
    v: SENT_SNAPSHOT_VERSION,
    locale,
    curatedProfileId,
    slug,
    // El documento lo escribió este mismo código con `toJsonResume`; la forma ya se comprobó arriba.
    document: document as unknown as ExportedResumeDocument,
  };
}
