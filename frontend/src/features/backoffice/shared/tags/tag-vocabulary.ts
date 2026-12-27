import type {
  AdminCuratedProfile,
  AdminExperience,
  AdminProject,
  AdminRepository,
  AdminSkillCategory,
} from '../admin-types';

/** Cuánto respalda a un tag lo que hay cargado (D4 de `add-tag-autocomplete`). */
export interface TagEvidence {
  /** Ítems que llevan el tag (un ítem cuenta una vez). */
  items: number;
  /** Los mismos con `visible` (las skills no tienen el campo y siempre cuentan). */
  visibleItems: number;
  /** Perfiles no archivados que lo tienen en `filterTags`, cualquiera sea su visibilidad. */
  profiles: number;
}

export interface TagVocabulary {
  /** Tags ordenados con `localeCompare`; las variantes de mayúsculas son tags distintos. */
  tags: string[];
  evidence: Map<string, TagEvidence>;
}

export type TagContext = 'item' | 'filter';

/** Texto de la opción de crear según el campo (D7). */
export const NEW_TAG_MARK: Record<TagContext, string> = {
  item: 'tag nuevo: no lo usa ningún perfil',
  filter: 'tag nuevo: ningún ítem lo usa',
};

/** Universo de tags disponible, tomado de los datos reales (experiencias, skills y proyectos). */
export function tagUniverse(
  experiences: readonly AdminExperience[] = [],
  categories: readonly AdminSkillCategory[] = [],
  projects: readonly AdminProject[] = [],
  extra: readonly string[] = [],
  repositories: readonly AdminRepository[] = [],
): string[] {
  const tags = new Set<string>(extra);
  for (const experience of experiences) for (const tag of experience.tags) tags.add(tag);
  for (const project of projects) for (const tag of project.tags) tags.add(tag);
  for (const repository of repositories) for (const tag of repository.tags) tags.add(tag);
  for (const category of categories) {
    for (const skill of category.skills) for (const tag of skill.tags) tags.add(tag);
  }
  return [...tags].sort((a, b) => a.localeCompare(b));
}

export interface BuildTagVocabularyInput {
  experiences: readonly AdminExperience[];
  categories: readonly AdminSkillCategory[];
  projects: readonly AdminProject[];
  repositories: readonly AdminRepository[];
  /** Si se edita un perfil, el llamador lo saca de esta lista y pasa su borrador en `extraFilterTags`. */
  profiles: readonly AdminCuratedProfile[];
  extraFilterTags?: readonly string[];
}

/**
 * Vocabulario de tags de las cuatro listas y de los `filterTags` de los perfiles no archivados,
 * con la evidencia de cada uno. Mismo criterio que `curated.unmatched-filter-tag` del servidor.
 */
export function buildTagVocabulary(input: BuildTagVocabularyInput): TagVocabulary {
  const activeProfiles = input.profiles.filter((profile) => profile.archivedAt === null);
  const extra = input.extraFilterTags ?? [];
  const tags = tagUniverse(
    input.experiences,
    input.categories,
    input.projects,
    [...activeProfiles.flatMap((profile) => profile.filterTags), ...extra],
    input.repositories,
  );

  const evidence = new Map<string, TagEvidence>(
    tags.map((tag) => [tag, { items: 0, visibleItems: 0, profiles: 0 }]),
  );
  const countItem = (itemTags: readonly string[], visible: boolean) => {
    for (const tag of new Set(itemTags)) {
      const entry = evidence.get(tag);
      if (!entry) continue;
      entry.items += 1;
      if (visible) entry.visibleItems += 1;
    }
  };
  for (const experience of input.experiences) countItem(experience.tags, experience.visible);
  for (const project of input.projects) countItem(project.tags, project.visible);
  for (const repository of input.repositories) countItem(repository.tags, repository.visible);
  for (const category of input.categories) {
    for (const skill of category.skills) countItem(skill.tags, true);
  }
  for (const profile of activeProfiles) {
    for (const tag of new Set(profile.filterTags)) {
      const entry = evidence.get(tag);
      if (entry) entry.profiles += 1;
    }
  }
  return { tags, evidence };
}

/** Minúsculas y sin acentos, para comparar lo escrito con el vocabulario (D6). */
export function normalizeTag(text: string): string {
  return text
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const itemsOf = (vocabulary: TagVocabulary, tag: string) =>
  vocabulary.evidence.get(tag)?.items ?? 0;

/**
 * Hasta `limit` sugerencias: primero los tags que empiezan con lo escrito y después los que lo
 * contienen; en cada grupo, más `items` primero y luego alfabético. Sin texto, los más usados.
 */
export function suggestTags(
  vocabulary: TagVocabulary,
  query: string,
  chosen: readonly string[],
  limit = 8,
): string[] {
  const needle = normalizeTag(query);
  const taken = new Set(chosen);
  const starts: string[] = [];
  const contains: string[] = [];
  for (const tag of vocabulary.tags) {
    if (taken.has(tag)) continue;
    const normalized = normalizeTag(tag);
    if (!needle || normalized.startsWith(needle)) starts.push(tag);
    else if (normalized.includes(needle)) contains.push(tag);
  }
  const byUse = (a: string, b: string) =>
    itemsOf(vocabulary, b) - itemsOf(vocabulary, a) || a.localeCompare(b);
  return [...starts.sort(byUse), ...contains.sort(byUse)].slice(0, limit);
}

/** El tag del vocabulario igual a lo escrito salvo mayúsculas; con varias variantes, la de más `items`. */
export function findExistingTag(vocabulary: TagVocabulary, text: string): string | null {
  const wanted = text.trim().toLocaleLowerCase('es');
  if (!wanted) return null;
  const matches = vocabulary.tags.filter((tag) => tag.toLocaleLowerCase('es') === wanted);
  if (matches.length === 0) return null;
  matches.sort((a, b) => itemsOf(vocabulary, b) - itemsOf(vocabulary, a) || a.localeCompare(b));
  return matches[0] ?? null;
}

/** Marca de texto de un tag existente en cada campo (D7); `null` si no lleva ninguna. */
export function describeTagEvidence(
  vocabulary: TagVocabulary,
  tag: string,
  context: TagContext,
): string | null {
  const evidence = vocabulary.evidence.get(tag);
  if (context === 'item') {
    return evidence && evidence.profiles === 0 ? 'ningún perfil lo filtra' : null;
  }
  const items = evidence?.items ?? 0;
  if (items === 0) return 'ningún ítem lo usa';
  if ((evidence?.visibleItems ?? 0) === 0) return 'solo en ítems ocultos';
  return null;
}
