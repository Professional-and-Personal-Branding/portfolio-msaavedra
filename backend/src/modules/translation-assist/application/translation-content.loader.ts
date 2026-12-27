import { Inject, Injectable } from '@nestjs/common';
import { CuratedProfile } from '../../curated-profile/domain/entities/curated-profile.entity';
import {
  CURATED_PROFILE_REPOSITORY,
  CuratedProfileRepository,
} from '../../curated-profile/domain/repositories/curated-profile.repository';
import { Certification } from '../../education/domain/entities/certification.entity';
import { Education } from '../../education/domain/entities/education.entity';
import {
  CERTIFICATION_REPOSITORY,
  CertificationRepository,
  EDUCATION_REPOSITORY,
  EducationRepository,
} from '../../education/domain/repositories/education.repository';
import { Experience } from '../../experience/domain/entities/experience.entity';
import {
  EXPERIENCE_REPOSITORY,
  ExperienceRepository,
} from '../../experience/domain/repositories/experience.repository';
import { FeaturedRepository } from '../../featured-repository/domain/entities/featured-repository.entity';
import {
  FEATURED_REPOSITORY_REPOSITORY,
  FeaturedRepositoryRepository,
} from '../../featured-repository/domain/repositories/featured-repository.repository';
import { Profile } from '../../profile/domain/entities/profile.entity';
import {
  PROFILE_REPOSITORY,
  ProfileRepository,
} from '../../profile/domain/repositories/profile.repository';
import { Project } from '../../project/domain/entities/project.entity';
import {
  PROJECT_REPOSITORY,
  ProjectRepository,
} from '../../project/domain/repositories/project.repository';
import { SkillCategory } from '../../skill/domain/entities/skill-category.entity';
import {
  SKILL_CATEGORY_REPOSITORY,
  SkillCategoryRepository,
} from '../../skill/domain/repositories/skill-category.repository';
import { SocialLink } from '../../social-link/domain/entities/social-link.entity';
import {
  SOCIAL_LINK_REPOSITORY,
  SocialLinkRepository,
} from '../../social-link/domain/repositories/social-link.repository';

/** Todo lo guardado que puede pedir una propuesta (D9): la fuente de la traducción es lo persistido. */
export interface TranslationContent {
  readonly profile: Profile | null;
  readonly experiences: readonly Experience[];
  readonly skillCategories: readonly SkillCategory[];
  readonly education: readonly Education[];
  readonly certifications: readonly Certification[];
  readonly projects: readonly Project[];
  readonly repositories: readonly FeaturedRepository[];
  readonly socialLinks: readonly SocialLink[];
  readonly curatedProfiles: readonly CuratedProfile[];
}

/**
 * Lee el contenido por los puertos de los módulos dueños (mismo patrón que `cv-consistency`): una
 * lectura por repositorio, en paralelo, nueve como máximo sin importar cuántos ítems se pidan. Solo
 * llama a métodos de lectura (regla R5 de `architecture.spec.ts`).
 */
@Injectable()
export class TranslationContentLoader {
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

  async load(): Promise<TranslationContent> {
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
    return {
      profile,
      experiences,
      skillCategories,
      education,
      certifications,
      projects,
      repositories,
      socialLinks,
      curatedProfiles,
    };
  }
}
