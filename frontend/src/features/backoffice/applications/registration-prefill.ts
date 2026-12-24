import type { AdminCuratedProfile, JobPosting } from '../shared/admin-types';
import type { ApplicationFormValues } from './application-form';

/** Lo que se precarga en el diálogo de alta: solo los campos que la fuente conoce. */
export type RegistrationPrefill = Pick<
  ApplicationFormValues,
  'company' | 'role' | 'jobUrl' | 'portal'
>;

/**
 * Portal del enlace según la fuente de la vacante (D10 de `add-application-from-job-posting`):
 * los tres portales cerrados tienen nombre propio; el JSON-LD y el texto pegado no dicen de dónde
 * salieron.
 */
export function portalFromSource(source: JobPosting['source']): string {
  switch (source) {
    case 'GREENHOUSE':
      return 'greenhouse';
    case 'LEVER':
      return 'lever';
    case 'ASHBY':
      return 'ashby';
    default:
      return '';
  }
}

/** Empresa, puesto, URL (`applyUrl` antes que `sourceUrl`) y portal de una vacante importada. */
export function prefillFromJobPosting(
  posting: Pick<JobPosting, 'company' | 'title' | 'applyUrl' | 'sourceUrl' | 'source'>,
): RegistrationPrefill {
  return {
    company: posting.company ?? '',
    role: posting.title,
    jobUrl: posting.applyUrl ?? posting.sourceUrl ?? '',
    portal: portalFromSource(posting.source),
  };
}

/** El id del perfil si figura en la lista del panel; si no, `''` (se ignora sin aviso). */
export function prefillFromProfile(
  id: string | null,
  profiles: readonly Pick<AdminCuratedProfile, 'id'>[],
): string {
  if (id === null) return '';
  return profiles.some((profile) => profile.id === id) ? id : '';
}
