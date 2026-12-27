import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, Clock } from '../../../../shared/domain/clock';
import { Locale } from '../../../../shared/domain/i18n';
import { Ok, ok } from '../../../../shared/domain/result';
import {
  PROFILE_VIEW_REPOSITORY,
  ProfileViewRepository,
} from '../../../analytics/domain/repositories/profile-view.repository';
import {
  CURATED_PROFILE_INSPECTOR,
  CuratedProfileInspector,
} from '../../../curated-profile/application/ports/curated-profile-inspector';
import { healthViewsWindowStart } from '../../domain/health/views-window';
import { buildCuratedProfileHealth, toHealthSummary } from '../build-curated-profile-health';
import { buildCvReport } from '../build-cv-report';
import { CuratedProfileHealthSummaryOutput } from '../curated-profile-health.output';
import { LoadCvContent } from '../load-cv-content';
import { coldProfileSince, toCvActivity } from '../to-cv-activity';

export interface ListCuratedProfileHealthInput {
  readonly locale: Locale;
}

/**
 * Salud de todos los perfiles curados, archivados incluidos y en el orden de
 * `GET /api/admin/curated-profiles` (D7 de `add-curated-profile-health`). Las lecturas son
 * fijas: el contenido (nueve), dos agregados de visitas y una inspección de todos los perfiles,
 * sin importar cuántos haya. Solo lee.
 */
@Injectable()
export class ListCuratedProfileHealthUseCase {
  constructor(
    private readonly content: LoadCvContent,
    @Inject(CURATED_PROFILE_INSPECTOR) private readonly inspector: CuratedProfileInspector,
    @Inject(PROFILE_VIEW_REPOSITORY) private readonly views: ProfileViewRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(
    input: ListCuratedProfileHealthInput,
  ): Promise<Ok<CuratedProfileHealthSummaryOutput[]>> {
    const { snapshot, curatedProfiles } = await this.content.load();
    const now = this.clock.now();
    const [coldViews, windowViews, inspections] = await Promise.all([
      this.views.countHumanViewsByProfileSince(coldProfileSince(now)),
      this.views.countHumanViewsByProfileSince(healthViewsWindowStart(now)),
      this.inspector.inspect(curatedProfiles),
    ]);
    const report = buildCvReport(
      snapshot,
      now.toISOString().slice(0, 7),
      input.locale,
      toCvActivity(now, curatedProfiles, coldViews),
    );
    const windowById = new Map(windowViews.map((row) => [row.curatedProfileId, row.views]));
    return ok(
      curatedProfiles.map((profile, index) =>
        toHealthSummary(
          buildCuratedProfileHealth({
            profile,
            report,
            inspection: inspections[index],
            humanViews30d: windowById.get(profile.id) ?? 0,
            locale: input.locale,
          }),
        ),
      ),
    );
  }
}
