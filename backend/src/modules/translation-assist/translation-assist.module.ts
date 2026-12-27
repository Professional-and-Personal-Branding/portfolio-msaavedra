import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { AuthModule } from '../auth/auth.module';
import { CuratedProfileModule } from '../curated-profile/curated-profile.module';
import { EducationModule } from '../education/education.module';
import { ExperienceModule } from '../experience/experience.module';
import { FeaturedRepositoryModule } from '../featured-repository/featured-repository.module';
import { ProfileModule } from '../profile/profile.module';
import { ProjectModule } from '../project/project.module';
import { SkillModule } from '../skill/skill.module';
import { SocialLinkModule } from '../social-link/social-link.module';
import { TranslationContentLoader } from './application/translation-content.loader';
import { EstimateTranslationProposalUseCase } from './application/use-cases/estimate-translation-proposal.use-case';
import { ProposeTranslationsUseCase } from './application/use-cases/propose-translations.use-case';
import { AdminTranslationController } from './infrastructure/controllers/admin-translation.controller';

/**
 * Traducción EN asistida con IA (`add-ai-translation-assist`, D1). Sin persistencia propia: lee el
 * contenido por los puertos de los módulos dueños (como `cv-consistency`) y recibe el runner de
 * `ai` por token. Vive aparte porque la ruta pública no puede importar `modules/ai` (regla 2) y
 * `ai` no debe importar los módulos de contenido. Solo propone: nunca escribe contenido.
 */
@Module({
  imports: [
    AuthModule,
    AiModule,
    ProfileModule,
    ExperienceModule,
    SkillModule,
    EducationModule,
    ProjectModule,
    FeaturedRepositoryModule,
    SocialLinkModule,
    CuratedProfileModule,
  ],
  controllers: [AdminTranslationController],
  providers: [
    TranslationContentLoader,
    EstimateTranslationProposalUseCase,
    ProposeTranslationsUseCase,
  ],
})
export class TranslationAssistModule {}
