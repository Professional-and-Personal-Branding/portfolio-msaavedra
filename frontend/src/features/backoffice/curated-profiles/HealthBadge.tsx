import { Link } from 'react-router';
import type { CuratedProfileHealthSummary } from '../shared/admin-types';
import { StatusBadge } from '../shared/StatusBadge';
import { HEALTH_LEVEL_META, healthAccessibleName } from './health-text';

/**
 * Semáforo de salud de una fila del listado (D13 de `add-curated-profile-health`): Listo, Con avisos
 * o Con errores, y enlaza a la pestaña Publicación del perfil. Los archivados no se pintan.
 */
export function HealthBadge({ health }: { health: CuratedProfileHealthSummary }) {
  if (health.level === 'archived') return null;
  const meta = HEALTH_LEVEL_META[health.level];
  return (
    <Link
      to={`/admin/perfiles/${health.id}?tab=publicacion`}
      aria-label={healthAccessibleName(health.slug, health.level, health.summary)}
      className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <StatusBadge icon={meta.icon} label={meta.label} tone={meta.tone} />
    </Link>
  );
}
