import { Link } from 'react-router';
import { formatCount } from '@/shared/i18n/plural';
import { ACTIVE_STATUSES, localToday } from '../applications/application-status';
import { filterFollowUp } from '../applications/follow-up';
import { useApplications, useApplicationSummary } from '../applications/use-applications-api';
import { needsAttention } from '../integrations/integration-text';
import { AiUsageNotice } from '../integrations/AiUsageNotice';
import { IntegrationsNotice } from '../integrations/IntegrationsNotice';
import { useAiUsage } from '../integrations/use-ai-usage-api';
import { useIntegrations } from '../integrations/use-integrations-api';
import { ApplicationsStrip } from './ApplicationsStrip';

/**
 * Región «Avisos» (D6 de `restyle-admin-shell-and-components`): agrupa en una sola franja los
 * avisos de postulaciones, integraciones e IA que apliquen, cada uno con su texto y su condición.
 * Si ninguno aplica, la región no se renderiza. Cuando no hay postulaciones activas, la línea «Sin
 * postulaciones activas» (requisito «Franja de postulaciones») va suelta, fuera de la región: no es
 * un aviso.
 */
export function DashboardAlerts() {
  const summary = useApplicationSummary().data;
  const integrations = useIntegrations().data;
  const aiState = useAiUsage().data?.state;

  const showApplications = summary !== undefined && summary.active > 0;
  const showIntegrations = integrations !== undefined && needsAttention(integrations.providers);
  const showAi = aiState === 'EXHAUSTED' || aiState === 'PROVIDER_BLOCKED';
  const hasAlerts = showApplications || showIntegrations || showAi;

  return (
    <>
      {summary !== undefined && !showApplications && <ApplicationsStrip summary={summary} />}
      {hasAlerts && (
        <section aria-labelledby="avisos" className="flex flex-col gap-2">
          <h2 id="avisos" className="sr-only">
            Avisos
          </h2>
          {showApplications && <ApplicationsStrip summary={summary} />}
          {showIntegrations && <IntegrationsNotice />}
          {showAi && <AiUsageNotice />}
        </section>
      )}
    </>
  );
}

/**
 * «Para hacer hoy» (D6): los conteos de seguimiento de las postulaciones activas, con enlaces a
 * la lista ya filtrada. Comparte la clave de la lista *Activas* con Postulaciones. Sin pendientes,
 * o si la consulta falla, no se pinta.
 */
export function TodayStrip() {
  const active = useApplications(ACTIVE_STATUSES);
  if (!active.data) return null;
  const today = localToday();
  const due = filterFollowUp(active.data, 'hoy', today).length;
  const stale = filterFollowUp(active.data, 'estancadas', today).length;
  if (due === 0 && stale === 0) return null;
  return (
    <section
      aria-labelledby="para-hoy"
      className="surface flex flex-wrap items-center gap-3 px-4 py-3"
    >
      <h2 id="para-hoy" className="text-base font-semibold">
        Para hacer hoy
      </h2>
      <div className="ml-auto flex flex-wrap items-center gap-4 text-sm">
        {due > 0 && (
          <Link
            to="/admin/postulaciones?seguimiento=hoy"
            className="font-medium text-brand-ink hover:underline"
          >
            {due} para hoy
          </Link>
        )}
        {stale > 0 && (
          <Link
            to="/admin/postulaciones?seguimiento=estancadas"
            className="font-medium text-brand-ink hover:underline"
          >
            {formatCount(stale, { one: 'estancada', other: 'estancadas' })}
          </Link>
        )}
      </div>
    </section>
  );
}
