import { ApplicationStatus } from '../../domain/application-status';

/** Aperturas del enlace de una postulación: solo visitas `HUMAN`, en toda la historia (D8). */
export interface ApplicationShareLinkOutput {
  id: string;
  label: string;
  code: string;
  revoked: boolean;
  opens: number;
  /** ISO 8601 de la primera apertura de una persona, o null. */
  firstOpenedAt: string | null;
  /** ISO 8601 de la última apertura de una persona, o null. */
  lastOpenedAt: string | null;
}

/** La vacante de la que salió la postulación (change `add-application-from-job-posting`, D7). */
export interface ApplicationJobPostingOutput {
  id: string;
  title: string;
}

/** Versión enviada de una postulación: solo las fechas; el documento va por su propia ruta (D7). */
export interface ApplicationSentSnapshotOutput {
  /** ISO 8601 de la captura. */
  takenAt: string;
  /** ISO 8601 de la purga, o null si el documento sigue vigente. */
  purgedAt: string | null;
}

/** Postulación tal como la ve el panel (D2, D6, D8). */
export interface ApplicationOutput {
  id: string;
  company: string;
  role: string;
  jobUrl: string | null;
  portal: string | null;
  notes: string | null;
  status: ApplicationStatus;
  /** `AAAA-MM-DD`; nula con `DRAFT`. */
  appliedAt: string | null;
  /** ISO 8601. */
  statusChangedAt: string;
  /** `AAAA-MM-DD`; nula si no hay próxima acción y siempre en los estados cerrados (D2). */
  nextActionAt: string | null;
  /** Proceso activo sin cambios de estado por más del umbral de su etapa (D3). */
  stale: boolean;
  curatedProfileId: string | null;
  profileSlug: string | null;
  shareLink: ApplicationShareLinkOutput | null;
  /** Vacante de origen, o null (alta manual o vacante borrada). */
  jobPosting: ApplicationJobPostingOutput | null;
  /** Versión enviada (change `add-sent-profile-snapshot`), o null si no hay. Nunca lleva el documento. */
  sentSnapshot: ApplicationSentSnapshotOutput | null;
  /** Estados a los que puede pasar (D6): el panel arma el selector con estos. */
  nextStatuses: ApplicationStatus[];
  /** ISO 8601. */
  createdAt: string;
  /** ISO 8601. */
  updatedAt: string;
}

/** Conteo por estado (los siete, con ceros) y procesos en curso (D9). */
export interface ApplicationSummaryOutput {
  byStatus: Record<ApplicationStatus, number>;
  active: number;
}
