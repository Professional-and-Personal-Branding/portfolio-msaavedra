import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, Clock } from '../../../../shared/domain/clock';
import { NotFoundError } from '../../../../shared/domain/errors';
import { Locale } from '../../../../shared/domain/i18n';
import { fail, ok, Result } from '../../../../shared/domain/result';
import {
  PROFILE_VIEW_REPOSITORY,
  ProfileViewRepository,
} from '../../../analytics/domain/repositories/profile-view.repository';
import {
  CURATED_PROFILE_INSPECTOR,
  CuratedProfileInspector,
} from '../../../curated-profile/application/ports/curated-profile-inspector';
import { healthViewsWindowStart } from '../../domain/health/views-window';
import { buildCuratedProfileHealth } from '../build-curated-profile-health';
import { buildCvReport } from '../build-cv-report';
import { CuratedProfileHealthOutput } from '../curated-profile-health.output';
import { LoadCvContent } from '../load-cv-content';
import { coldProfileSince, toCvActivity } from '../to-cv-activity';

export interface GetCuratedProfileHealthInput {
  readonly id: string;
  readonly locale: Locale;
}

/**
 * Salud de un perfil curado guardado (D1 y D7 de `add-curated-profile-health`). Corre la misma
 * lectura completa que Revisión y el listado y se queda con un perfil: las reglas de perfil
 * curado necesitan todo el contenido (`unmatched-filter-tag` mira todos los ítems visibles). Solo
 * lee. Las visitas son dos agregados distintos: la ventana del perfil frío (`now − 30 días`) y la
 * cifra del panel (30 días calendario UTC, D8).
 */
@Injectable()
export class GetCuratedProfileHealthUseCase {
  constructor(
    private readonly content: LoadCvContent,
    @Inject(CURATED_PROFILE_INSPECTOR) private readonly inspector: CuratedProfileInspector,
    @Inject(PROFILE_VIEW_REPOSITORY) private readonly views: ProfileViewRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(
    input: GetCuratedProfileHealthInput,
  ): Promise<Result<CuratedProfileHealthOutput, NotFoundError>> {
    const { snapshot, curatedProfiles } = await this.content.load();
    const profile = curatedProfiles.find((candidate) => candidate.id === input.id);
    if (!profile) return fail(new NotFoundError('Perfil curado', input.id));

    const now = this.clock.now();
    const [coldViews, windowViews, [inspection]] = await Promise.all([
      this.views.countHumanViewsByProfileSince(coldProfileSince(now)),
      this.views.countHumanViewsByProfileSince(healthViewsWindowStart(now)),
      this.inspector.inspect([profile]),
    ]);
    const report = buildCvReport(
      snapshot,
      now.toISOString().slice(0, 7),
      input.locale,
      toCvActivity(now, curatedProfiles, coldViews),
    );
    return ok(
      buildCuratedProfileHealth({
        profile,
        report,
        inspection,
        humanViews30d: windowViews.find((row) => row.curatedProfileId === profile.id)?.views ?? 0,
        locale: input.locale,
      }),
    );
  }
}
