import { computeTagCoverage } from '../../../../shared/domain/tag-coverage';
import { CuratedProfile } from '../entities/curated-profile.entity';

/** Cantidad máxima de perfiles base que se sugieren (D4). */
export const MAX_BASE_CANDIDATES = 3;

export interface BaseProfileCandidate {
  readonly profile: CuratedProfile;
  /** `filterTags` del perfil que la vacante detectó, por tag ascendente. */
  readonly matchedTags: string[];
  readonly matchedCount: number;
  /** Cantidad de `filterTags` distintos del perfil. */
  readonly filterTagCount: number;
}

/**
 * Perfiles base sugeridos para una vacante (D4 de `add-intake-smart-defaults`, pura): por
 * solapamiento entre los términos detectados y los `filterTags` de cada perfil. Descarta los
 * archivados, los de `filterTags` vacío (`[]` significa «todo» y no dice nada del puesto) y los sin
 * coincidencias. Ordena por coincidencias, después por proporción (el perfil más enfocado) y por
 * `slug`, que es único: el orden es total y determinístico. Toma los primeros 3.
 */
export function rankBaseProfiles(
  detectedTerms: readonly string[],
  profiles: readonly CuratedProfile[],
): BaseProfileCandidate[] {
  const candidates: BaseProfileCandidate[] = [];
  for (const profile of profiles) {
    if (profile.isArchived) continue;
    const tags = [...new Set(profile.filterTags)].sort();
    if (tags.length === 0) continue;
    const coverage = computeTagCoverage(detectedTerms, { tags, evidence: new Map() });
    if (coverage.coveredCount === 0) continue;
    candidates.push({
      profile,
      matchedTags: coverage.covered.map((entry) => entry.tag),
      matchedCount: coverage.coveredCount,
      filterTagCount: tags.length,
    });
  }
  const ratio = (candidate: BaseProfileCandidate) =>
    candidate.matchedCount / candidate.filterTagCount;
  return candidates
    .sort(
      (a, b) =>
        b.matchedCount - a.matchedCount ||
        ratio(b) - ratio(a) ||
        a.profile.slug.localeCompare(b.profile.slug),
    )
    .slice(0, MAX_BASE_CANDIDATES);
}
