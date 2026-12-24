import { Link } from 'react-router';
import { Button } from '@/shared/components/ui/button';
import { formatCount } from '@/shared/i18n/plural';
import { issueHref } from '../revision/issue-links';
import type { CuratedProfileHealth, CuratedProfileHealthCheck } from '../shared/admin-types';
import { StatusBadge } from '../shared/StatusBadge';
import { useCuratedProfileHealth } from '../shared/use-admin-api';
import { HEALTH_LEVEL_META, healthCountsText } from './health-text';

const GROUPS = [
  { severity: 'error', title: 'Errores' },
  { severity: 'warning', title: 'Avisos' },
  { severity: 'info', title: 'Sugerencias' },
] as const;

const LOCALE_NAMES = { es: 'español', en: 'inglés' } as const;

interface HealthPanelProps {
  /** `undefined` = perfil sin guardar. */
  profile: { id: string; slug: string; archivedAt: string | null } | undefined;
  /** Hay cambios sin guardar: la salud refleja lo último guardado. */
  dirty: boolean;
}

/**
 * «Antes de publicar» (D13 de `add-curated-profile-health`): la salud del perfil guardado en la
 * pestaña Publicación. Nunca bloquea nada: solo informa y enlaza a donde se corrige cada hallazgo.
 */
export function HealthPanel({ profile, dirty }: HealthPanelProps) {
  const health = useCuratedProfileHealth(profile?.id);

  if (profile?.archivedAt) return null;

  return (
    <section aria-labelledby="antes-de-publicar" className="flex flex-col gap-2">
      <h2 id="antes-de-publicar" className="text-sm font-semibold">
        Antes de publicar
      </h2>
      {!profile ? (
        <p className="text-xs text-text-dim">Guardá el perfil para revisar su salud.</p>
      ) : health.isPending ? (
        <p role="status" className="text-xs text-text-dim">
          Revisando la salud del perfil…
        </p>
      ) : health.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-danger-ink">
          <span>No se pudo revisar la salud del perfil.</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void health.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <HealthReport health={health.data} dirty={dirty} />
      )}
    </section>
  );
}

function HealthReport({ health, dirty }: { health: CuratedProfileHealth; dirty: boolean }) {
  if (health.level === 'archived') return null;
  const meta = HEALTH_LEVEL_META[health.level];
  const counts = healthCountsText(health.summary);
  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge icon={meta.icon} label={meta.label} tone={meta.tone} />
        <span className="text-text-muted">{counts || 'Sin hallazgos'}</span>
        <span className="text-xs text-text-dim">
          {formatCount(health.humanViews30d, {
            one: 'visita humana en 30 días',
            other: 'visitas humanas en 30 días',
          })}
          {' · '}
          {formatCount(health.activeShareLinks, {
            one: 'enlace de seguimiento activo',
            other: 'enlaces de seguimiento activos',
          })}
        </span>
      </p>
      {dirty && (
        <p role="status" className="text-xs text-text-dim">
          Refleja lo último guardado. Guardá para volver a revisar.
        </p>
      )}
      {GROUPS.map(({ severity, title }) => {
        const checks = health.checks.filter((check) => check.severity === severity);
        if (checks.length === 0) return null;
        return <HealthGroup key={severity} title={title} checks={checks} />;
      })}
    </div>
  );
}

/** «Falta 1 texto en inglés» / «Faltan 3 textos en inglés». */
function missingText(count: number, locale: keyof typeof LOCALE_NAMES): string {
  return count === 1
    ? `Falta 1 texto en ${LOCALE_NAMES[locale]}`
    : `Faltan ${count} textos en ${LOCALE_NAMES[locale]}`;
}

function HealthGroup({ title, checks }: { title: string; checks: CuratedProfileHealthCheck[] }) {
  const missing = checks.filter((check) => check.code === 'i18n.missing-translation');
  const others = checks.filter((check) => check.code !== 'i18n.missing-translation');
  return (
    <section aria-label={title} className="flex flex-col gap-1.5">
      <h3 className="text-xs font-semibold tracking-wide text-text-muted uppercase">{title}</h3>
      <ul className="flex flex-col gap-1.5">
        {others.map((check, index) => (
          <li key={`${check.code}-${check.entityId}-${check.field ?? ''}-${index}`}>
            <CheckLine check={check} />
          </li>
        ))}
        {(['es', 'en'] as const).map((locale) => {
          const ofLocale = missing.filter((check) => String(check.params.locale) === locale);
          if (ofLocale.length === 0) return null;
          return (
            <li key={locale}>
              <details>
                <summary className="cursor-pointer text-sm">
                  {missingText(ofLocale.length, locale)}
                </summary>
                <ul className="mt-1 flex flex-col gap-1.5 pl-4">
                  {ofLocale.map((check, index) => (
                    <li key={`${check.entityId}-${check.field ?? ''}-${index}`}>
                      <CheckLine check={check} />
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CheckLine({ check }: { check: CuratedProfileHealthCheck }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
      <span>{check.message}</span>
      <Link
        to={issueHref(check.entityType, check.entityId, check.code, check.field)}
        className="text-xs text-brand-ink underline underline-offset-2"
        aria-label={`Abrir ${check.entityLabel}: ${check.message}`}
      >
        Abrir
      </Link>
    </p>
  );
}
