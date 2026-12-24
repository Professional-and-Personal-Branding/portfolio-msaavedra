import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, Clock } from '../../../../shared/domain/clock';
import { Locale } from '../../../../shared/domain/i18n';
import { Ok, ok } from '../../../../shared/domain/result';
import {
  PROFILE_VIEW_REPOSITORY,
  ProfileViewRepository,
} from '../../../analytics/domain/repositories/profile-view.repository';
import { buildCvReport } from '../build-cv-report';
import { CvConsistencyReport } from '../cv-consistency.output';
import { LoadCvContent } from '../load-cv-content';
import { coldProfileSince, toCvActivity } from '../to-cv-activity';

export interface RunCvConsistencyCheckInput {
  readonly locale: Locale;
}

/**
 * Revisión de consistencia del CV (D9 de `add-cv-consistency-rules`). Solo lee: una consulta
 * por repositorio, en paralelo y fijas (nueve, en `LoadCvContent`), más una de visitas por perfil
 * (D10 de `add-application-follow-up`), sin importar cuántos ítems haya, y nunca llama a un
 * método de escritura. `asOf` es el mes UTC del reloj inyectado (D11).
 */
@Injectable()
export class RunCvConsistencyCheckUseCase {
  constructor(
    private readonly content: LoadCvContent,
    @Inject(PROFILE_VIEW_REPOSITORY) private readonly views: ProfileViewRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(input: RunCvConsistencyCheckInput): Promise<Ok<CvConsistencyReport>> {
    const { snapshot, curatedProfiles } = await this.content.load();
    const now = this.clock.now();
    const humanViews = await this.views.countHumanViewsByProfileSince(coldProfileSince(now));
    const activity = toCvActivity(now, curatedProfiles, humanViews);
    const asOf = now.toISOString().slice(0, 7);
    return ok(buildCvReport(snapshot, asOf, input.locale, activity));
  }
}
