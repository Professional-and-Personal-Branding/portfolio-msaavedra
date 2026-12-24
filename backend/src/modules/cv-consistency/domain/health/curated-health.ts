import { CV_ISSUE_CODES, CvIssue, CvIssueCode, CvIssueParams, CvSeverity } from '../cv-issue';

/**
 * Salud de un perfil curado (change `add-curated-profile-health`, D4 a D6): los hallazgos de la
 * revisión que tocan lo que el perfil muestra, más dos chequeos de secciones que solo existen
 * acá. Los dos códigos nuevos NO entran en `CV_ISSUE_CODES`: Revisión y `cv:lint` no cambian.
 */
export const CURATED_HEALTH_SECTION_CODES = ['section.single-item', 'section.empty'] as const;
export type CuratedHealthSectionCode = (typeof CURATED_HEALTH_SECTION_CODES)[number];

/** Severidad fija de cada chequeo de sección (D5). */
export const CURATED_HEALTH_SECTION_SEVERITY: Readonly<
  Record<CuratedHealthSectionCode, CvSeverity>
> = {
  'section.single-item': 'warning',
  'section.empty': 'info',
};

/** Código de un chequeo de la salud: los de Revisión más los de secciones. */
export const CURATED_HEALTH_CHECK_CODES = [
  ...CV_ISSUE_CODES,
  ...CURATED_HEALTH_SECTION_CODES,
] as const;
export type CuratedHealthCheckCode = CvIssueCode | CuratedHealthSectionCode;

export const CURATED_HEALTH_LEVELS = ['ok', 'warning', 'error', 'archived'] as const;
export type CuratedHealthLevel = (typeof CURATED_HEALTH_LEVELS)[number];

/** Hallazgo de un chequeo de sección: tiene la forma de `CvIssue` con el código ampliado. */
export interface CuratedHealthSectionIssue extends Omit<CvIssue, 'code'> {
  readonly code: CuratedHealthSectionCode;
}

/** Arma un chequeo de sección con la severidad del catálogo (siempre sobre el perfil curado). */
export function sectionIssue(
  code: CuratedHealthSectionCode,
  profileId: string,
  params: CvIssueParams,
): CuratedHealthSectionIssue {
  return {
    code,
    severity: CURATED_HEALTH_SECTION_SEVERITY[code],
    entityType: 'curatedProfile',
    entityId: profileId,
    field: 'sections',
    params,
  };
}

/**
 * Nivel de un perfil (D6): el peor hallazgo que no sea una sugerencia. Un perfil archivado no
 * tiene nada que decir (sus reglas no corren y su link responde 404).
 */
export function healthLevel(
  summary: Readonly<Record<CvSeverity, number>>,
  archived: boolean,
): CuratedHealthLevel {
  if (archived) return 'archived';
  if (summary.error > 0) return 'error';
  if (summary.warning > 0) return 'warning';
  return 'ok';
}
