import { Inject, Injectable } from '@nestjs/common';
import {
  CURATED_PROFILE_REPOSITORY,
  CuratedProfileRepository,
} from '../../curated-profile/domain/repositories/curated-profile.repository';
import { CuratedProfile } from '../../curated-profile/domain/entities/curated-profile.entity';
import {
  CERTIFICATION_REPOSITORY,
  CertificationRepository,
  EDUCATION_REPOSITORY,
  EducationRepository,
} from '../../education/domain/repositories/education.repository';
import {
  EXPERIENCE_REPOSITORY,
  ExperienceRepository,
} from '../../experience/domain/repositories/experience.repository';
import {
  FEATURED_REPOSITORY_REPOSITORY,
  FeaturedRepositoryRepository,
} from '../../featured-repository/domain/repositories/featured-repository.repository';
import {
  PROFILE_REPOSITORY,
  ProfileRepository,
} from '../../profile/domain/repositories/profile.repository';
import {
  PROJECT_REPOSITORY,
  ProjectRepository,
} from '../../project/domain/repositories/project.repository';
import {
  SKILL_CATEGORY_REPOSITORY,
  SkillCategoryRepository,
} from '../../skill/domain/repositories/skill-category.repository';
import {
  SOCIAL_LINK_REPOSITORY,
  SocialLinkRepository,
} from '../../social-link/domain/repositories/social-link.repository';
import { CvSnapshot } from '../domain/cv-snapshot';
import { toCvSnapshot } from './to-cv-snapshot';

/** Todo el contenido que miran las reglas: la instantánea y los perfiles curados tal cual. */
export interface LoadedCvContent {
  readonly snapshot: CvSnapshot;
  readonly curatedProfiles: readonly CuratedProfile[];
}

/**
 * La lectura de los nueve repositorios de la revisión (D7 de `add-curated-profile-health`),
 * extraída de `RunCvConsistencyCheckUseCase` para compartirla con la salud de los perfiles: una
 * consulta por repositorio, en paralelo y fijas, sin importar cuántos ítems haya. Solo lee.
 */
@Injectable()
export class LoadCvContent {
  constructor(
    @Inject(PROFILE_REPOSITORY) private readonly profiles: ProfileRepository,
    @Inject(EXPERIENCE_REPOSITORY) private readonly experiences: ExperienceRepository,
    @Inject(SKILL_CATEGORY_REPOSITORY) private readonly skills: SkillCategoryRepository,
    @Inject(EDUCATION_REPOSITORY) private readonly education: EducationRepository,
    @Inject(CERTIFICATION_REPOSITORY) private readonly certifications: CertificationRepository,
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(FEATURED_REPOSITORY_REPOSITORY)
    private readonly repositories: FeaturedRepositoryRepository,
    @Inject(SOCIAL_LINK_REPOSITORY) private readonly socialLinks: SocialLinkRepository,
    @Inject(CURATED_PROFILE_REPOSITORY) private readonly curatedProfiles: CuratedProfileRepository,
  ) {}

  async load(): Promise<LoadedCvContent> {
    const [
      profile,
      experiences,
      skillCategories,
      education,
      certifications,
      projects,
      repositories,
      socialLinks,
      curatedProfiles,
    ] = await Promise.all([
      this.profiles.findOne(),
      this.experiences.findAll(),
      this.skills.findAll(),
      this.education.findAll(),
      this.certifications.findAll(),
      this.projects.findAll(),
      this.repositories.findAll(),
      this.socialLinks.findAll(),
      this.curatedProfiles.findAll(),
    ]);
    const snapshot = toCvSnapshot({
      profile,
      experiences,
      skillCategories,
      education,
      certifications,
      projects,
      repositories,
      socialLinks,
      curatedProfiles,
    });
    return { snapshot, curatedProfiles };
  }
}
