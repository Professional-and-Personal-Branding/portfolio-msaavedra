import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '../../../../shared/domain/errors';
import { fail, ok, Result } from '../../../../shared/domain/result';
import {
  PROFILE_VIEW_REPOSITORY,
  KindCount,
  ProfileViewAggregate,
  ProfileViewRepository,
  ShareLinkCount,
  SourceCount,
  ViewScope,
} from '../../domain/repositories/profile-view.repository';
import { previousRange } from '../../domain/services/range-boundaries';
import { aggregateByReferrer } from '../../domain/services/normalize-referrer';
import { VIEW_KINDS } from '../../domain/view-kind';

export const DEFAULT_RANGE_DAYS = 30;

export interface AggregateProfileViewsInput {
  from?: Date;
  to?: Date;
  /** Inyectable para tests. */
  now?: Date;
  /** URL pública del sitio (`FRONTEND_URL`): sus visitas cuentan como origen `interno`. */
  siteUrl?: string | null;
  /** Id del perfil curado: limita todo el agregado a ese perfil (D1 de `add-dashboard-profile-filter`). */
  profileId?: string;
}

export interface ProfileViewsOutput extends ProfileViewAggregate {
  from: string;
  to: string;
  /** Por origen normalizado (D5), descendente. Su suma es `total`. */
  byReferrer: { referrer: string; views: number }[];
  /** Todas las filas del rango por tipo: siempre HUMAN, OWNER y BOT, en ese orden (D7). */
  byKind: KindCount[];
  /** Visitas `HUMAN` atribuidas a un enlace de seguimiento; su suma es `<= total` (D9). */
  byShareLink: ShareLinkCount[];
  /** Visitas `HUMAN` con portal (`source`); su suma es `<= total`. */
  bySource: SourceCount[];
  /** Período inmediatamente anterior, de la misma longitud, con el mismo perfil (D4). */
  previous: { from: string; to: string; total: number };
}

/**
 * Lectura agregada de visitas (spec `profile-view-analytics`); default: últimos
 * 30 días. El origen se normaliza acá, sobre el `referrer` ya guardado.
 */
@Injectable()
export class AggregateProfileViewsUseCase {
  constructor(@Inject(PROFILE_VIEW_REPOSITORY) private readonly views: ProfileViewRepository) {}

  async execute(
    input: AggregateProfileViewsInput,
  ): Promise<Result<ProfileViewsOutput, ValidationError | NotFoundError>> {
    const now = input.now ?? new Date();
    const to = input.to ?? now;
    const from = input.from ?? new Date(to.getTime() - DEFAULT_RANGE_DAYS * 86_400_000);
    if (from > to) {
      return fail(new ValidationError('from no puede ser posterior a to', ['from', 'to']));
    }
    // El orden de validación es: rango (400) y después el perfil (404), sin leer visitas (D3).
    if (input.profileId !== undefined) {
      const profile = await this.views.findProfileRef(input.profileId);
      if (!profile) return fail(new NotFoundError('Perfil curado'));
    }
    const scope: ViewScope =
      input.profileId === undefined
        ? { from, to }
        : { from, to, curatedProfileId: input.profileId };
    const previous = previousRange({ from, to });
    const previousScope: ViewScope =
      input.profileId === undefined ? previous : { ...previous, curatedProfileId: input.profileId };
    const [aggregate, referrers, kinds, shareLinks, sources, previousTotal] = await Promise.all([
      this.views.aggregate(scope),
      this.views.countByReferrer(scope),
      this.views.countByKind(scope),
      this.views.countByShareLink(scope),
      this.views.countBySource(scope),
      this.views.countHuman(previousScope),
    ]);
    return ok({
      from: from.toISOString(),
      to: to.toISOString(),
      ...aggregate,
      byReferrer: aggregateByReferrer(referrers, input.siteUrl ?? null),
      byKind: VIEW_KINDS.map((kind) => ({
        kind,
        views: kinds.find((row) => row.kind === kind)?.views ?? 0,
      })),
      byShareLink: shareLinks,
      bySource: sources,
      previous: {
        from: previous.from.toISOString(),
        to: previous.to.toISOString(),
        total: previousTotal,
      },
    });
  }
}
