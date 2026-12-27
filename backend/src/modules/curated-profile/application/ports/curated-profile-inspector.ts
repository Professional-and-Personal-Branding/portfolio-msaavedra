import { CuratedProfile } from '../../domain/entities/curated-profile.entity';
import { SectionId } from '../../domain/services/resolve-sections';

export const CURATED_PROFILE_INSPECTOR = Symbol('CuratedProfileInspector');

export type InspectedEntityType =
  | 'experience'
  | 'skillCategory'
  | 'skill'
  | 'project'
  | 'repository'
  | 'education'
  | 'certification'
  | 'socialLink';

export interface CuratedProfileInspection {
  readonly profileId: string;
  /** `sectionsOrder` sin las ocultas y solo con ids del catálogo; vacío si `sectionsOrder` está vacío. */
  readonly requestedSections: readonly SectionId[];
  /** Secciones que la ruta pública pinta, en orden (`output.sections`). */
  readonly renderedSections: readonly SectionId[];
  /** Ítems por sección; Skills cuenta skills, no categorías. */
  readonly sectionItems: Readonly<Record<SectionId, number>>;
  /** Ids que la selección resuelve, por tipo. */
  readonly selectedIds: Readonly<Record<InspectedEntityType, readonly string[]>>;
  /** Enlaces de seguimiento no revocados del perfil. */
  readonly activeShareLinks: number;
}

/**
 * Puerto de lectura de lo que un perfil curado muestra (D2 de `add-curated-profile-health`).
 * Lo define, implementa y exporta `curated-profile` (dueño de la selección); quien lo consume
 * importa solo este archivo y las entidades de `domain/`.
 */
export interface CuratedProfileInspector {
  /** Una inspección por perfil recibido, en el mismo orden. Lee los datos una sola vez. */
  inspect(profiles: readonly CuratedProfile[]): Promise<CuratedProfileInspection[]>;
}
