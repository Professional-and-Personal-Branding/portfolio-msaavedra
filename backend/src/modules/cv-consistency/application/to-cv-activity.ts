import { ProfileHumanViews } from '../../analytics/domain/repositories/profile-view.repository';
import { CuratedProfile } from '../../curated-profile/domain/entities/curated-profile.entity';
import { HOME_SLUG } from '../../curated-profile/domain/services/home-slug';
import { CvActivitySnapshot } from '../domain/cv-activity';
import { NO_RECENT_VIEWS_DAYS } from '../domain/rules/no-recent-views.rule';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Desde cuándo cuenta la regla del perfil frío: `now − 30 días`, un tiempo transcurrido (D9 del change 9). */
export function coldProfileSince(now: Date): Date {
  return new Date(now.getTime() - NO_RECENT_VIEWS_DAYS * DAY_MS);
}

/**
 * Instantánea de actividad de los perfiles curados (D10 de `add-application-follow-up`) a partir
 * de las visitas humanas ya agregadas por perfil. La comparten Revisión y la salud, así que la
 * regla del perfil frío es la misma en las dos.
 */
export function toCvActivity(
  now: Date,
  curatedProfiles: readonly CuratedProfile[],
  humanViews: readonly ProfileHumanViews[],
): CvActivitySnapshot {
  const viewed = new Map(humanViews.map((row) => [row.curatedProfileId, row.views]));
  return {
    now,
    curatedProfiles: curatedProfiles.map((profile) => ({
      id: profile.id,
      visibility: profile.visibility,
      listed: profile.listed,
      archived: profile.isArchived,
      isHome: profile.slug === HOME_SLUG,
      createdAt: profile.createdAt ?? null,
      humanViewsInWindow: viewed.get(profile.id) ?? 0,
    })),
  };
}
