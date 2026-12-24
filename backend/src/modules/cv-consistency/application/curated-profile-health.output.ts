import { CvEntityType, CvIssueParams, CvSeverity } from '../domain/cv-issue';
import { CuratedHealthCheckCode, CuratedHealthLevel } from '../domain/health/curated-health';

/** Un chequeo de la salud: la forma de `CvIssueOutput` con el código ampliado (D7). */
export interface CuratedProfileHealthCheckOutput {
  readonly code: CuratedHealthCheckCode;
  readonly severity: CvSeverity;
  readonly entityType: CvEntityType;
  readonly entityId: string;
  /** Nombre legible del ítem, en el idioma pedido. */
  readonly entityLabel: string;
  readonly field: string | null;
  readonly message: string;
  readonly params: CvIssueParams;
}

/** Elemento de `GET /api/admin/consistency/curated-profiles`. */
export interface CuratedProfileHealthSummaryOutput {
  readonly id: string;
  readonly slug: string;
  readonly level: CuratedHealthLevel;
  readonly summary: Readonly<Record<CvSeverity, number>>;
}

/** Respuesta de `GET /api/admin/consistency/curated-profiles/{id}`. */
export interface CuratedProfileHealthOutput extends CuratedProfileHealthSummaryOutput {
  /** Mes de referencia `YYYY-MM` (UTC), el mismo que el de Revisión. */
  readonly asOf: string;
  readonly checks: readonly CuratedProfileHealthCheckOutput[];
  /** Faltantes de traducción de `checks`, por idioma. */
  readonly translations: { readonly es: number; readonly en: number };
  /** Enlaces de seguimiento no revocados. */
  readonly activeShareLinks: number;
  /** Visitas `HUMAN` en 30 días calendario UTC con hoy incluido. */
  readonly humanViews30d: number;
}
