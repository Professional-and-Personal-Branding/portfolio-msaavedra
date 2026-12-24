import type { AdminExperience } from '../shared/admin-types';
import { matchesQuery } from '../shared/text-match';

/** Valores de `?estado=` de la lista de experiencias (D2 y D6 de `add-admin-list-toolbar`). */
export const EXPERIENCE_STATE_FILTERS = ['todas', 'visibles', 'ocultas'] as const;
export type ExperienceStateFilter = (typeof EXPERIENCE_STATE_FILTERS)[number];
export const DEFAULT_EXPERIENCE_STATE: ExperienceStateFilter = 'todas';

export const EXPERIENCE_STATE_LABELS: Readonly<Record<ExperienceStateFilter, string>> = {
  todas: 'Todas',
  visibles: 'Visibles',
  ocultas: 'Ocultas',
};

export interface ExperienceListFilter {
  q: string;
  estado: ExperienceStateFilter;
}

/**
 * Empresa, rol (ES y EN), tags y tecnologías; cada tag o tecnología es un campo. Filtra sin
 * reordenar: el orden canónico (`startDate` desc, `order` asc) de la API se conserva.
 */
export function filterExperiences(
  experiences: readonly AdminExperience[],
  { q, estado }: ExperienceListFilter,
): AdminExperience[] {
  return experiences.filter((experience) => {
    if (estado === 'visibles' && !experience.visible) return false;
    if (estado === 'ocultas' && experience.visible) return false;
    return matchesQuery(q, [
      experience.company,
      experience.role.es,
      experience.role.en,
      ...experience.tags,
      ...experience.technologies,
    ]);
  });
}
