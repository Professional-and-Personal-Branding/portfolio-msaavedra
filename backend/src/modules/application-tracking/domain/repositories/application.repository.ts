import { Locale } from '../../../../shared/domain/i18n';
import { Result } from '../../../../shared/domain/result';
import { ApplicationStatus } from '../application-status';
import { Application, NewApplicationProps } from '../entities/application.entity';
import { ApplicationNotFoundError } from '../errors/application-not-found.error';
import { RegistrationKeyTakenError } from '../errors/registration-key-taken.error';
import { ShareLinkAlreadyTrackedError } from '../errors/share-link-already-tracked.error';

export const APPLICATION_REPOSITORY = Symbol('ApplicationRepository');

/** Lo que la lista muestra del enlace sin otra consulta (D8). */
export interface ApplicationShareLinkRef {
  readonly id: string;
  readonly label: string;
  readonly code: string;
  readonly revoked: boolean;
}

/** La vacante de la que salió una postulación, leída en la misma consulta (D3). */
export interface ApplicationJobPostingRef {
  readonly id: string;
  readonly title: string;
}

/** Lo que solo fija el registro (D4, D6): la vacante de origen y la clave de idempotencia. */
export interface ApplicationRegistration {
  readonly jobPostingId: string | null;
  readonly registrationKey: string;
}

/** Una postulación con el `slug` del perfil, el enlace y la vacante, leídos en la misma consulta. */
export interface ApplicationWithRefs {
  readonly application: Application;
  readonly profileSlug: string | null;
  readonly jobPosting: ApplicationJobPostingRef | null;
  readonly shareLink: ApplicationShareLinkRef | null;
}

/** Sobre de la versión enviada tal como se escribe (D12): el documento es opaco para el dominio. */
export interface SentSnapshotPayload {
  readonly v: number;
  readonly locale: Locale;
  readonly curatedProfileId: string;
  readonly slug: string;
  readonly document: unknown;
}

/** Lo que se escribe junto con el cambio de estado: el sobre y el momento de la captura. */
export interface SentSnapshotWrite {
  readonly payload: SentSnapshotPayload;
  readonly takenAt: Date;
}

/** Lo guardado de una postulación para la ruta de consulta; el documento solo sale por acá (D7). */
export interface StoredSentSnapshot {
  readonly curatedProfileId: string | null;
  /** El sobre sin interpretar: lo lee `parseSentSnapshotEnvelope`. */
  readonly sentSnapshot: unknown;
  readonly takenAt: Date | null;
  readonly purgedAt: Date | null;
}

export interface ApplicationFilter {
  /** Sin valor o vacío: todas. */
  readonly statuses?: readonly ApplicationStatus[];
}

export interface ApplicationRepository {
  /** `updatedAt` descendente e `id` descendente; una sola consulta con los datos de referencia. */
  list(filter: ApplicationFilter): Promise<ApplicationWithRefs[]>;
  findById(id: string): Promise<ApplicationWithRefs | null>;
  /** La postulación registrada con esa clave de idempotencia, o `null`. */
  findByRegistrationKey(registrationKey: string): Promise<ApplicationWithRefs | null>;
  /**
   * El enlace repetido (único) se traduce a `ShareLinkAlreadyTrackedError`; con `registration`,
   * una clave ya usada se traduce a `RegistrationKeyTakenError`.
   */
  create(
    props: NewApplicationProps,
    registration?: ApplicationRegistration,
    sentSnapshot?: SentSnapshotWrite,
  ): Promise<Result<ApplicationWithRefs, ShareLinkAlreadyTrackedError | RegistrationKeyTakenError>>;
  /** Una sola escritura con todos los campos; falla si la postulación ya no existe. */
  update(
    application: Application,
    sentSnapshot?: SentSnapshotWrite,
  ): Promise<Result<ApplicationWithRefs, ShareLinkAlreadyTrackedError | ApplicationNotFoundError>>;
  /** `false` si ya no existía. */
  delete(id: string): Promise<boolean>;
  /** Un `groupBy`; los estados sin filas pueden faltar. */
  countByStatus(): Promise<Partial<Record<ApplicationStatus, number>>>;
  /** El sobre de la versión enviada (D7); `null` si la postulación no existe. */
  findSentSnapshot(id: string): Promise<StoredSentSnapshot | null>;
  /**
   * Retención (D8): vacía el documento de las postulaciones cerradas con `statusChangedAt` anterior a
   * `cutoff`, sella `purgedAt` con `now` y no mueve `updatedAt`. Sin `apply` solo cuenta.
   */
  purgeSentSnapshots(cutoff: Date, now: Date, apply: boolean): Promise<number>;
  /** ¿Otra postulación (distinta de `exceptId`) ya usa el enlace? */
  isShareLinkTracked(shareLinkId: string, exceptId?: string): Promise<boolean>;
}
