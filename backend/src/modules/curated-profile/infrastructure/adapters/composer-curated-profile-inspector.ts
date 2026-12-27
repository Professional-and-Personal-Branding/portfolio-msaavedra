import { Inject, Injectable } from '@nestjs/common';
import { CuratedProfile } from '../../domain/entities/curated-profile.entity';
import {
  SHARE_LINK_REPOSITORY,
  ShareLinkRepository,
} from '../../domain/repositories/share-link.repository';
import { isSectionId, SECTION_IDS, SectionId } from '../../domain/services/resolve-sections';
import {
  CuratedProfileInspection,
  CuratedProfileInspector,
} from '../../application/ports/curated-profile-inspector';
import { CuratedProfileOutput } from '../../application/dto/curated-profile.output';
import { CuratedProfileResolution } from '../../application/mappers/curated-profile.mapper';
import { CuratedProfileComposer } from '../../application/services/curated-profile.composer';

/** Ítems que cada sección pinta, a partir de la salida ya compuesta (`hero`, `stats` y `contact` cuentan 1 si tienen datos). */
function sectionItems(output: CuratedProfileOutput): Record<SectionId, number> {
  const counts: Record<SectionId, number> = {
    hero: output.profile !== null ? 1 : 0,
    stats: output.profile !== null ? 1 : 0,
    experience: output.experiences.length,
    skills: output.skillCategories.reduce((sum, category) => sum + category.skills.length, 0),
    projects: output.projects.length,
    repositories: output.repositories.length,
    education: output.education.length,
    certifications: output.certifications.length,
    presence: output.socialLinks.length,
    contact: output.profile?.email ? 1 : 0,
  };
  return counts;
}

/** `sectionsOrder` sin ocultas, solo con ids del catálogo y sin repetidos. */
function requestedSections(curated: CuratedProfile): SectionId[] {
  const hidden = new Set(curated.sectionsHidden);
  const seen = new Set<string>();
  const result: SectionId[] = [];
  for (const id of curated.sectionsOrder) {
    if (!isSectionId(id) || hidden.has(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

function selectedIds(
  resolution: CuratedProfileResolution,
): CuratedProfileInspection['selectedIds'] {
  return {
    experience: resolution.experiences.map((e) => e.id),
    skillCategory: resolution.skillCategories.map((c) => c.id),
    skill: resolution.skillCategories.flatMap((c) => c.skills.map((s) => s.id)),
    project: resolution.projects.map((p) => p.id),
    repository: resolution.repositories.map((r) => r.id),
    education: resolution.education.map((e) => e.id),
    certification: resolution.certifications.map((c) => c.id),
    socialLink: resolution.socialLinks.map((l) => l.id),
  };
}

/**
 * Inspector que compone cada perfil con `CuratedProfileComposer` (el mismo de la ruta pública y el
 * preview) sobre una sola lectura de contenido (D2 y D3 de `add-curated-profile-health`). El
 * idioma es `es` y el tema no se resuelve: ni los conteos ni los ids dependen de ellos.
 */
@Injectable()
export class ComposerCuratedProfileInspector implements CuratedProfileInspector {
  constructor(
    private readonly composer: CuratedProfileComposer,
    @Inject(SHARE_LINK_REPOSITORY) private readonly shareLinks: ShareLinkRepository,
  ) {}

  async inspect(profiles: readonly CuratedProfile[]): Promise<CuratedProfileInspection[]> {
    const [sources, active] = await Promise.all([
      this.composer.loadSources(),
      this.shareLinks.countActiveByProfile(profiles.map((p) => p.id)),
    ]);
    const activeById = new Map(active.map((row) => [row.curatedProfileId, row.count]));
    return profiles.map((curated) => {
      const { output, resolution } = this.composer.composeFrom(sources, curated, 'es', null);
      return {
        profileId: curated.id,
        requestedSections: requestedSections(curated),
        renderedSections: output.sections.filter((id): id is SectionId =>
          (SECTION_IDS as readonly string[]).includes(id),
        ),
        sectionItems: sectionItems(output),
        selectedIds: selectedIds(resolution),
        activeShareLinks: activeById.get(curated.id) ?? 0,
      };
    });
  }
}
