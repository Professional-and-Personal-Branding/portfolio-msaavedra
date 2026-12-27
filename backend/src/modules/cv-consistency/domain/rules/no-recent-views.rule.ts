import { CvActivitySnapshot } from '../cv-activity';
import { CvIssue, issue } from '../cv-issue';

/** Ventana de la regla: días de antigüedad mínima y de visitas que se miran (D9). */
export const NO_RECENT_VIEWS_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * `curated.no-recent-views` (D9): un perfil público y listado, que no es la home, creado hace al
 * menos 30 días y sin ninguna visita `HUMAN` en los últimos 30. Los archivados, `PRIVATE`,
 * `PROTECTED` y no listados quedan afuera: no figuran en listados ni en el sitemap.
 */
export function noRecentViewsRule(activity: CvActivitySnapshot): CvIssue[] {
  const oldEnough = activity.now.getTime() - NO_RECENT_VIEWS_DAYS * DAY_MS;
  return activity.curatedProfiles
    .filter(
      (profile) =>
        !profile.archived &&
        profile.visibility === 'PUBLIC' &&
        profile.listed &&
        !profile.isHome &&
        profile.createdAt !== null &&
        profile.createdAt.getTime() <= oldEnough &&
        profile.humanViewsInWindow === 0,
    )
    .map((profile) =>
      issue('curated.no-recent-views', 'curatedProfile', profile.id, null, {
        days: NO_RECENT_VIEWS_DAYS,
      }),
    );
}
