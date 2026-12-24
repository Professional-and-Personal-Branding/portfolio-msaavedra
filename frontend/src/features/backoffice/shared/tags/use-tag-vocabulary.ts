import { useMemo } from 'react';
import { useRepositories, useProjects } from '../../proyectos/use-proyectos-api';
import { useCuratedProfilesAdmin, useExperiences, useSkillCategories } from '../use-admin-api';
import { buildTagVocabulary, type TagVocabulary } from './tag-vocabulary';

export interface UseTagVocabularyOptions {
  /** Borrador de los `filterTags` del perfil que se edita (constructor). */
  extraFilterTags?: readonly string[];
  /** Id del perfil que se edita: cuenta con su borrador, no con lo guardado. */
  excludeProfileId?: string;
}

/**
 * Vocabulario de tags armado con las cinco consultas que ya existen (D5 de `add-tag-autocomplete`).
 * `null` hasta que las cinco tienen datos o si alguna falla: el campo funciona sin sugerencias.
 */
export function useTagVocabulary(options: UseTagVocabularyOptions = {}): TagVocabulary | null {
  const experiences = useExperiences();
  const categories = useSkillCategories();
  const projects = useProjects();
  const repositories = useRepositories();
  const profiles = useCuratedProfilesAdmin();
  const { extraFilterTags, excludeProfileId } = options;

  return useMemo(() => {
    if (
      !experiences.data ||
      !categories.data ||
      !projects.data ||
      !repositories.data ||
      !profiles.data
    ) {
      return null;
    }
    return buildTagVocabulary({
      experiences: experiences.data,
      categories: categories.data,
      projects: projects.data,
      repositories: repositories.data,
      profiles: excludeProfileId
        ? profiles.data.filter((profile) => profile.id !== excludeProfileId)
        : profiles.data,
      extraFilterTags,
    });
  }, [
    experiences.data,
    categories.data,
    projects.data,
    repositories.data,
    profiles.data,
    extraFilterTags,
    excludeProfileId,
  ]);
}
