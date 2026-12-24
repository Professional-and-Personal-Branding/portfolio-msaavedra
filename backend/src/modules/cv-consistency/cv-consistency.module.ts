import { Module } from '@nestjs/common';
import { CLOCK, systemClock } from '../../shared/domain/clock';
import { AnalyticsModule } from '../analytics/analytics.module';
import { AuthModule } from '../auth/auth.module';
import { CuratedProfileModule } from '../curated-profile/curated-profile.module';
import { EducationModule } from '../education/education.module';
import { ExperienceModule } from '../experience/experience.module';
import { FeaturedRepositoryModule } from '../featured-repository/featured-repository.module';
import { ProfileModule } from '../profile/profile.module';
import { ProjectModule } from '../project/project.module';
import { SkillModule } from '../skill/skill.module';
import { SocialLinkModule } from '../social-link/social-link.module';
import { LoadCvContent } from './application/load-cv-content';
import { GetCuratedProfileHealthUseCase } from './application/use-cases/get-curated-profile-health.use-case';
import { ListCuratedProfileHealthUseCase } from './application/use-cases/list-curated-profile-health.use-case';
import { RunCvConsistencyCheckUseCase } from './application/use-cases/run-cv-consistency-check.use-case';
import { AdminCuratedProfileHealthController } from './infrastructure/controllers/admin-curated-profile-health.controller';
import { AdminCvConsistencyController } from './infrastructure/controllers/admin-cv-consistency.controller';

/**
 * Revisión de consistencia del CV (`add-cv-consistency-rules`). No tiene persistencia propia:
 * lee por los puertos que ya exportan los demás módulos (incluido el de visitas de `analytics`)
 * y, para la salud de los perfiles, el inspector de `curated-profile` (`CURATED_PROFILE_INSPECTOR`).
 */
@Module({
  imports: [
    AuthModule,
    AnalyticsModule,
    ProfileModule,
    ExperienceModule,
    SkillModule,
    EducationModule,
    ProjectModule,
    FeaturedRepositoryModule,
    SocialLinkModule,
    CuratedProfileModule,
  ],
  controllers: [AdminCvConsistencyController, AdminCuratedProfileHealthController],
  providers: [
    { provide: CLOCK, useValue: systemClock },
    LoadCvContent,
    RunCvConsistencyCheckUseCase,
    ListCuratedProfileHealthUseCase,
    GetCuratedProfileHealthUseCase,
  ],
})
export class CvConsistencyModule {}
