import { DEFAULT_LOCALE, Locale } from '../../../../shared/domain/i18n';
import { ApplicationStatus } from '../application-status';

/** Lo que importa de la postulación **antes** del pedido para decidir si captura (D1). */
export interface SentSnapshotBefore {
  readonly status: ApplicationStatus;
  readonly sentSnapshotAt: Date | null;
  readonly sentSnapshotPurgedAt: Date | null;
}

/** Lo que importa de la postulación **después** de aplicar todo el pedido. */
export interface SentSnapshotAfter {
  readonly status: ApplicationStatus;
  readonly curatedProfileId: string | null;
}

/** ¿Hay una versión enviada vigente? (capturada y no purgada) */
export function hasLiveSentSnapshot(
  snapshot: Pick<SentSnapshotBefore, 'sentSnapshotAt' | 'sentSnapshotPurgedAt'>,
): boolean {
  return snapshot.sentSnapshotAt !== null && snapshot.sentSnapshotPurgedAt === null;
}

/**
 * ¿Hay que capturar la versión enviada? (D1, D2, D3) Solo al **entrar** en `APPLIED` (alta o cambio
 * de otro estado), con perfil vinculado después de todo el pedido y sin una versión vigente.
 * `before` es `null` en un alta.
 */
export function shouldTakeSentSnapshot(
  before: SentSnapshotBefore | null,
  after: SentSnapshotAfter,
): boolean {
  if (after.status !== 'APPLIED') return false;
  if (before !== null && before.status === 'APPLIED') return false;
  if (after.curatedProfileId === null) return false;
  return before === null || !hasLiveSentSnapshot(before);
}

/**
 * Idioma de lo enviado (D4): el elegido; si falta, el de la vacante vinculada cuando es `es` o
 * `en`; si no, el idioma por omisión.
 */
export function resolveSentLocale(
  sentLocale: Locale | undefined,
  jobPostingLanguage: string | null,
): Locale {
  if (sentLocale !== undefined) return sentLocale;
  if (jobPostingLanguage === 'es' || jobPostingLanguage === 'en') return jobPostingLanguage;
  return DEFAULT_LOCALE;
}
