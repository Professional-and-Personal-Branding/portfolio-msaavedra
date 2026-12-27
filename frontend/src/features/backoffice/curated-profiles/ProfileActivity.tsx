import { useMemo } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { formatCount } from '@/shared/i18n/plural';
import { formatPeriodDelta } from '../dashboard/period-delta';
import { rangeOfDays } from '../dashboard/ranges';
import { useAnalytics } from '../shared/use-admin-api';

const ACTIVITY_DAYS = 30;

interface ProfileActivityProps {
  /** `undefined` = perfil sin guardar. */
  profile: { id: string; slug: string } | undefined;
}

/**
 * «Actividad · últimos 30 días» (D8 de `add-dashboard-profile-filter`): lo que pasó con el perfil
 * guardado en el último mes, con la misma consulta y la misma clave de caché que el Dashboard
 * filtrado. Mira lo **guardado**: el borrador no le cambia nada. Sin perfil guardado no pide nada.
 */
export function ProfileActivity({ profile }: ProfileActivityProps) {
  const range = useMemo(() => rangeOfDays(ACTIVITY_DAYS), []);
  const analytics = useAnalytics(
    { ...range, profileId: profile?.id },
    { enabled: profile !== undefined },
  );

  return (
    <section aria-labelledby="actividad-30-dias" className="flex flex-col gap-2">
      <h2 id="actividad-30-dias" className="text-sm font-semibold">
        Actividad · últimos 30 días
      </h2>
      {!profile ? (
        <p className="text-xs text-text-dim">Guardá el perfil para ver su actividad.</p>
      ) : analytics.isPending ? (
        <p role="status" className="text-xs text-text-dim">
          Cargando la actividad…
        </p>
      ) : analytics.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-danger-ink">
          <span>No se pudo cargar la actividad del perfil.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void analytics.refetch()}
          >
            Reintentar
          </Button>
        </div>
      ) : analytics.data.total === 0 ? (
        <p className="text-sm text-text-muted">Nadie abrió este perfil en los últimos 30 días.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            <strong className="tabular-nums">
              {formatCount(analytics.data.total, {
                one: 'visita de personas',
                other: 'visitas de personas',
              })}
            </strong>
            <span className="block text-xs text-text-muted">
              {formatPeriodDelta(
                analytics.data.total,
                analytics.data.previous.total,
                ACTIVITY_DAYS,
              )}
            </span>
          </p>
          <div className="flex flex-col gap-1.5">
            <h3 className="text-xs font-semibold tracking-wide text-text-muted uppercase">
              Aperturas por enlace
            </h3>
            <ul className="flex flex-col gap-1.5">
              {analytics.data.byShareLink.map((row) => (
                <li key={row.shareLinkId} className="flex items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">
                    {row.label}
                    {row.portal && <span className="text-text-dim"> · {row.portal}</span>}
                    {row.revoked && (
                      <Badge variant="outline" className="ml-2 text-text-muted">
                        revocado
                      </Badge>
                    )}
                  </span>
                  <span className="font-semibold tabular-nums">{row.views}</span>
                </li>
              ))}
              <li className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate text-text-muted">Sin enlace</span>
                <span className="font-semibold tabular-nums">
                  {Math.max(
                    0,
                    analytics.data.total -
                      analytics.data.byShareLink.reduce((sum, row) => sum + row.views, 0),
                  )}
                </span>
              </li>
            </ul>
          </div>
        </div>
      )}
      {profile && (
        <Link
          to={`/admin?perfil=${encodeURIComponent(profile.id)}`}
          className="text-sm text-brand-ink hover:underline"
        >
          Ver en el Dashboard
        </Link>
      )}
    </section>
  );
}
