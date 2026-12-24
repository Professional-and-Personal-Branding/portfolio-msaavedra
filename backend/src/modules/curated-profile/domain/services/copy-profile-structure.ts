import { CuratedProfile } from '../entities/curated-profile.entity';

/**
 * Lo que un perfil nuevo hereda de otro como «estructura y diseño» (D5 de
 * `add-intake-smart-defaults`): los overrides de contenido, el tema y el orden de secciones.
 * No incluye textos, taxonomía, `filterTags`, visibilidad ni token: eso lo decide cada caso de uso.
 */
export interface ProfileStructure {
  readonly includeIds: string[];
  readonly excludeIds: string[];
  readonly themeId: string | null;
  readonly themeOverrides: unknown;
  readonly layout: string;
  readonly sectionsOrder: string[];
  readonly sectionsHidden: string[];
}

/**
 * Copia la estructura de un perfil con arrays nuevos. La usan duplicar y el borrador desde una
 * vacante, para que la regla de qué es «estructura» no pueda divergir entre los dos.
 */
export function copyProfileStructure(source: CuratedProfile): ProfileStructure {
  return {
    includeIds: [...source.includeIds],
    excludeIds: [...source.excludeIds],
    themeId: source.themeId,
    themeOverrides: structuredClone(source.themeOverrides ?? null),
    layout: source.layout,
    sectionsOrder: [...source.sectionsOrder],
    sectionsHidden: [...source.sectionsHidden],
  };
}
