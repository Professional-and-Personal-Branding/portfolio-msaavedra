import { SectionId } from '../../../curated-profile/domain/services/resolve-sections';
import { CvEntityType } from '../cv-issue';

/** Tipos de ítem que la selección de un perfil resuelve (los mismos que el inspector informa). */
export type SelectedEntityType =
  | 'experience'
  | 'skillCategory'
  | 'skill'
  | 'project'
  | 'repository'
  | 'education'
  | 'certification'
  | 'socialLink';

/** Lo que el filtro mira de la inspección: qué ítems se resuelven y qué secciones se pintan. */
export interface ProfileSelection {
  readonly profileId: string;
  readonly renderedSections: readonly SectionId[];
  readonly selectedIds: Readonly<Record<SelectedEntityType, readonly string[]>>;
}

interface Locatable {
  readonly entityType: CvEntityType;
  readonly entityId: string;
}

/** Sección que pinta cada tipo de ítem (D4). */
const SECTION_OF: Readonly<Record<SelectedEntityType, SectionId>> = {
  experience: 'experience',
  skillCategory: 'skills',
  skill: 'skills',
  project: 'projects',
  repository: 'repositories',
  education: 'education',
  certification: 'certifications',
  socialLink: 'presence',
};

/**
 * Conserva los hallazgos de Revisión que tocan lo que el perfil muestra (D4 de
 * `add-curated-profile-health`): los del propio perfil curado, los del perfil base y sus
 * idiomas (salen en todo perfil) y los de ítems que la selección resuelve en una sección que se
 * pinta. Lo que no ve el reclutador no cuenta. Respeta el orden de entrada.
 */
export function filterIssuesForProfile<T extends Locatable>(
  issues: readonly T[],
  selection: ProfileSelection,
): T[] {
  const rendered = new Set(selection.renderedSections);
  const selected = (type: SelectedEntityType, id: string): boolean =>
    rendered.has(SECTION_OF[type]) && selection.selectedIds[type].includes(id);

  return issues.filter((found) => {
    switch (found.entityType) {
      case 'curatedProfile':
        return found.entityId === selection.profileId;
      case 'profile':
      case 'language':
        return true;
      case 'skillCategory':
      case 'skill':
        // Un id de skill y uno de categoría no colisionan (cuid distintos), pero se miran los dos.
        return selected('skillCategory', found.entityId) || selected('skill', found.entityId);
      default:
        return selected(found.entityType, found.entityId);
    }
  });
}
