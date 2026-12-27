import { Locale } from '../../../shared/domain/i18n';
import { CuratedProfile } from '../../curated-profile/domain/entities/curated-profile.entity';
import { CuratedProfileInspection } from '../../curated-profile/application/ports/curated-profile-inspector';
import { CvSeverity } from '../domain/cv-issue';
import { healthLevel } from '../domain/health/curated-health';
import { filterIssuesForProfile } from '../domain/health/filter-issues-for-profile';
import { sectionChecks } from '../domain/health/section-checks';
import { compareOutputs } from './build-cv-report';
import { CvConsistencyReport } from './cv-consistency.output';
import { healthIssueMessage } from './cv-issue-messages';
import {
  CuratedProfileHealthCheckOutput,
  CuratedProfileHealthOutput,
  CuratedProfileHealthSummaryOutput,
} from './curated-profile-health.output';

export interface BuildCuratedProfileHealthInput {
  readonly profile: CuratedProfile;
  /** El reporte de Revisión con actividad, ya en el idioma pedido. */
  readonly report: CvConsistencyReport;
  readonly inspection: CuratedProfileInspection;
  readonly humanViews30d: number;
  readonly locale: Locale;
}

const emptySummary = (): Record<CvSeverity, number> => ({ error: 0, warning: 0, info: 0 });

/**
 * Salud de un perfil (D4 a D8 de `add-curated-profile-health`). Función pura: filtra los
 * hallazgos de Revisión por lo que el perfil muestra, suma los chequeos de secciones y arma
 * nivel, resumen y faltantes por idioma. El orden es el de Revisión. Un perfil archivado no
 * tiene hallazgos (sus reglas no corren y su link responde 404), pero informa visitas y enlaces.
 */
export function buildCuratedProfileHealth(
  input: BuildCuratedProfileHealthInput,
): CuratedProfileHealthOutput {
  const { profile, report, inspection, humanViews30d, locale } = input;
  const archived = profile.isArchived;

  const checks: CuratedProfileHealthCheckOutput[] = archived
    ? []
    : [
        ...filterIssuesForProfile(report.issues, inspection),
        ...sectionChecks(inspection).map((found): CuratedProfileHealthCheckOutput => ({
          code: found.code,
          severity: found.severity,
          entityType: found.entityType,
          entityId: found.entityId,
          entityLabel: profile.slug,
          field: found.field,
          message: healthIssueMessage(found, locale),
          params: found.params,
        })),
      ].sort(compareOutputs);

  const summary = emptySummary();
  const translations = { es: 0, en: 0 };
  for (const check of checks) {
    summary[check.severity] += 1;
    if (check.code === 'i18n.missing-translation') {
      if (check.params.locale === 'es') translations.es += 1;
      if (check.params.locale === 'en') translations.en += 1;
    }
  }

  return {
    id: profile.id,
    slug: profile.slug,
    level: healthLevel(summary, archived),
    asOf: report.asOf,
    summary,
    checks,
    translations,
    activeShareLinks: inspection.activeShareLinks,
    humanViews30d,
  };
}

/** El elemento del listado: lo mismo que el detalle sin hallazgos ni datos. */
export function toHealthSummary(
  health: CuratedProfileHealthOutput,
): CuratedProfileHealthSummaryOutput {
  return { id: health.id, slug: health.slug, level: health.level, summary: health.summary };
}
