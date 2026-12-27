import { Inject, Injectable } from '@nestjs/common';
import { Locale } from '../../../../shared/domain/i18n';
import {
  EXPERIENCE_REPOSITORY,
  ExperienceRepository,
} from '../../../experience/domain/repositories/experience.repository';
import { sortExperiences } from '../../../experience/domain/services/sort-experiences';
import {
  PROFILE_REPOSITORY,
  ProfileRepository,
} from '../../../profile/domain/repositories/profile.repository';
import {
  SKILL_CATEGORY_REPOSITORY,
  SkillCategoryRepository,
} from '../../../skill/domain/repositories/skill-category.repository';
import { Theme } from '../../../theme/domain/entities/theme.entity';
import {
  DEFAULT_THEME_SLUG,
  THEME_REPOSITORY,
  ThemeRepository,
} from '../../../theme/domain/repositories/theme.repository';
import { mergeThemeTokens } from '../../../theme/domain/services/merge-theme-tokens';
import { CuratedProfile } from '../../domain/entities/curated-profile.entity';
import { completeSections, resolveSections } from '../../domain/services/resolve-sections';
import { selectByTags, SelectionCriteria } from '../../domain/services/select-by-tags';
import { selectSkillCategories } from '../../domain/services/select-skill-categories';
import { CuratedProfileOutput } from '../dto/curated-profile.output';
import {
  CuratedProfileResolution,
  toCuratedProfileOutput,
} from '../mappers/curated-profile.mapper';
import { Experience } from '../../../experience/domain/entities/experience.entity';
import { Profile } from '../../../profile/domain/entities/profile.entity';
import { SkillCategory } from '../../../skill/domain/entities/skill-category.entity';
import { PortfolioSections, PortfolioSectionsLoader } from './portfolio-sections.loader';
import { sectionsWithData } from './sections-with-data';

/** Lo que lee `loadSources()`: todo el contenido que la composición necesita menos el tema. */
export interface ComposerSources {
  readonly profile: Profile | null;
  /** Solo las visibles (`findAllVisible`). */
  readonly experiences: readonly Experience[];
  readonly skillCategories: readonly SkillCategory[];
  readonly portfolio: PortfolioSections;
}

/**
 * Pasos 3-5 y 7 de `CLAUDE.md § ResolveCuratedProfile`: dado un perfil curado
 * (persistido o en borrador) reúne los datos, aplica la selección por tags con
 * overrides, resuelve tema y secciones y devuelve el DTO de presentación.
 *
 * Lo comparten la ruta pública (`ResolveCuratedProfileUseCase`, que añade
 * visibilidad, token y registro de visita) y el preview del backoffice
 * (`PreviewCuratedProfileUseCase`), para que no puedan divergir
 * (spec `admin-curated-profile-preview`).
 */
@Injectable()
export class CuratedProfileComposer {
  constructor(
    @Inject(PROFILE_REPOSITORY) private readonly profiles: ProfileRepository,
    @Inject(EXPERIENCE_REPOSITORY) private readonly experiences: ExperienceRepository,
    @Inject(SKILL_CATEGORY_REPOSITORY) private readonly skillCategories: SkillCategoryRepository,
    @Inject(THEME_REPOSITORY) private readonly themes: ThemeRepository,
    private readonly sectionsLoader: PortfolioSectionsLoader,
  ) {}

  async compose(curated: CuratedProfile, locale: Locale): Promise<CuratedProfileOutput> {
    return (await this.composeWithResolution(curated, locale)).output;
  }

  /**
   * Igual que `compose`, pero además devuelve las entidades de dominio ya
   * seleccionadas (bilingües, sin resolver). Lo usan el preview, para detectar
   * faltantes de traducción sin repetir la selección por tags, y el inspector.
   */
  async composeWithResolution(
    curated: CuratedProfile,
    locale: Locale,
  ): Promise<{ output: CuratedProfileOutput; resolution: CuratedProfileResolution }> {
    // Lecturas en paralelo.
    const [sources, theme] = await Promise.all([
      this.loadSources(),
      this.resolveTheme(curated.themeId),
    ]);
    return this.composeFrom(sources, curated, locale, theme);
  }

  /**
   * Las lecturas de contenido de la composición, sin el tema (D3 de
   * `add-curated-profile-health`): perfil, experiencias visibles, categorías y las cinco
   * secciones complementarias. Quien compone varios perfiles las lee una vez.
   */
  async loadSources(): Promise<ComposerSources> {
    const [profile, experiences, skillCategories, portfolio] = await Promise.all([
      this.profiles.findOne(),
      this.experiences.findAllVisible(),
      this.skillCategories.findAll(),
      this.sectionsLoader.load(),
    ]);
    return { profile, experiences, skillCategories, portfolio };
  }

  /** Composición pura sobre lo ya leído: la misma que hace `composeWithResolution`. */
  composeFrom(
    sources: ComposerSources,
    curated: CuratedProfile,
    locale: Locale,
    theme: Theme | null,
  ): { output: CuratedProfileOutput; resolution: CuratedProfileResolution } {
    const { profile, portfolio } = sources;
    const allExperiences = sources.experiences;
    const allCategories = sources.skillCategories;

    const criteria: SelectionCriteria = {
      filterTags: curated.filterTags,
      includeIds: curated.includeIds,
      excludeIds: curated.excludeIds,
    };

    // Experiencias y proyectos: solo visibles → selección por tags/overrides → orden.
    const experiences = sortExperiences(
      selectByTags(
        allExperiences.filter((e) => e.visible),
        criteria,
      ),
    );
    const projects = selectByTags(portfolio.projects, criteria).sort((a, b) => a.order - b.order);
    // Repositorios: mismo espacio de ids y de tags que los proyectos. La clave se conserva
    // aunque la sección no llegue al mínimo (el constructor la usa para avisar).
    const repositories = selectByTags(portfolio.repositories, criteria).sort(
      (a, b) => a.order - b.order,
    );

    // Skills por categoría (sin categorías vacías).
    const skillCategories = selectSkillCategories(allCategories, criteria);

    // Tema: base + overrides (merge profundo). Secciones.
    const resolvedTheme = theme
      ? { theme, tokens: mergeThemeTokens(theme.tokens, curated.themeOverrides) }
      : null;
    const sections = resolveSections(curated.sectionsOrder, curated.sectionsHidden);

    const resolution: CuratedProfileResolution = {
      curated,
      locale,
      profile,
      experiences,
      skillCategories,
      projects,
      repositories,
      education: portfolio.education,
      certifications: portfolio.certifications,
      socialLinks: portfolio.socialLinks,
      theme: resolvedTheme,
      sections,
    };
    const output = toCuratedProfileOutput(resolution);
    // El orden final, con relleno, se decide acá: el cliente lo renderiza tal cual
    // (spec `curated-profile-resolution`).
    return {
      output: { ...output, sections: completeSections(sections, sectionsWithData(output)) },
      resolution,
    };
  }

  /** Tema propio → preset por defecto → null (la resolución nunca falla por el tema). */
  private async resolveTheme(themeId: string | null): Promise<Theme | null> {
    if (themeId) {
      const own = await this.themes.findById(themeId);
      if (own) return own;
    }
    return this.themes.findBySlug(DEFAULT_THEME_SLUG);
  }
}
