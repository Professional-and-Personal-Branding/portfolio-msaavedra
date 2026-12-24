import {
  MIN_REPOSITORIES_FOR_SECTION,
  SectionId,
} from '../../../curated-profile/domain/services/resolve-sections';
import { CuratedHealthSectionIssue, sectionIssue } from './curated-health';

/** Lo que los chequeos de secciones miran de la inspección del perfil. */
export interface SectionInspection {
  readonly profileId: string;
  readonly requestedSections: readonly SectionId[];
  readonly renderedSections: readonly SectionId[];
  readonly sectionItems: Readonly<Record<SectionId, number>>;
}

/**
 * Secciones de lista donde un solo ítem es raro. Formación, Certificaciones y Presencia quedan
 * afuera (un título, una credencial o un enlace es lo habitual) y Repositorios ya exige 2.
 */
const SINGLE_ITEM_SECTIONS: readonly SectionId[] = ['experience', 'skills', 'projects'];

/** Mínimo de ítems para que una sección se pinte. */
function minItems(section: SectionId): number {
  return section === 'repositories' ? MIN_REPOSITORIES_FOR_SECTION : 1;
}

/**
 * Chequeos de secciones (D5 de `add-curated-profile-health`), puros sobre la inspección:
 * - `section.single-item`: una sección de `SINGLE_ITEM_SECTIONS` que se pinta con un solo ítem.
 * - `section.empty`: una sección que el owner pidió en `sectionsOrder` (y no ocultó) y el sitio no
 *   pinta por falta de datos. Con `sectionsOrder` vacío no hay secciones pedidas y no emite.
 */
export function sectionChecks(inspection: SectionInspection): CuratedHealthSectionIssue[] {
  const found: CuratedHealthSectionIssue[] = [];
  const rendered = new Set(inspection.renderedSections);

  for (const section of SINGLE_ITEM_SECTIONS) {
    if (rendered.has(section) && inspection.sectionItems[section] === 1) {
      found.push(sectionIssue('section.single-item', inspection.profileId, { section, items: 1 }));
    }
  }
  for (const section of inspection.requestedSections) {
    if (rendered.has(section)) continue;
    found.push(
      sectionIssue('section.empty', inspection.profileId, {
        section,
        items: inspection.sectionItems[section],
        min: minItems(section),
      }),
    );
  }
  return found;
}
