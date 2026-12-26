import { Eye, Globe, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { formatCount } from '@/shared/i18n/plural';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { isHttpError } from '@/shared/lib/api-client';
import { profilePath } from '@/shared/lib/profile-link';
import { PageHeader } from '../shared/PageHeader';
import { AiUsageNotice } from '../integrations/AiUsageNotice';
import { IntegrationsNotice } from '../integrations/IntegrationsNotice';
import { ApplicationsStrip } from './ApplicationsStrip';
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { adminKeys, useAnalytics, useCuratedProfilesAdmin } from '../shared/use-admin-api';
import { useViewParam } from '../shared/use-view-param';
import type { ProfileViews } from '../shared/admin-types';
import { formatPeriodDelta } from './period-delta';
import { ALL_PROFILES, ProfileSelect, ProfileStrip } from './ProfileFilter';
import { DEFAULT_RANGE_DAYS, formatDay, RANGE_OPTIONS, rangeOfDays } from './ranges';

const RANGE_VALUES: readonly string[] = RANGE_OPTIONS.map((option) => option.value);

/** Dashboard de visitas (spec `admin-analytics-dashboard`). Gráficos propios, sin librería. */
export function DashboardPage() {
  // Rango en la URL (D7): recargar o compartir el enlace conserva lo que se estaba mirando.
  const [days, setDays] = useViewParam<string>('dias', RANGE_VALUES, DEFAULT_RANGE_DAYS);
  const range = useMemo(() => rangeOfDays(Number(days)), [days]);
  const profiles = useCuratedProfilesAdmin();
  const client = useQueryClient();

  // Perfil en la URL (D6): `?perfil=<id>`; elegir «Todos» borra el parámetro. Un id que la lista
  // no tiene (un perfil borrado) se lee como «Todos» sin reescribir la URL.
  const [searchParams] = useSearchParams();
  const urlProfile = searchParams.get('perfil');
  const profileList = profiles.data ?? [];
  const profileIds = useMemo(
    () => (profiles.data ?? []).map((profile) => profile.id),
    [profiles.data],
  );
  const [selected, setSelected] = useViewParam<string>(
    'perfil',
    [ALL_PROFILES, ...profileIds],
    ALL_PROFILES,
    { omitFallback: true },
  );
  const profileId = selected === ALL_PROFILES ? undefined : selected;
  const chosen = profileId === undefined ? undefined : profileList.find((p) => p.id === profileId);
  // Con `?perfil=` en la URL, la consulta espera a la lista: así no se pide el agregado global
  // para reemplazarlo un instante después por el filtrado.
  const waitingForList = profiles.isPending && urlProfile !== null;
  const analytics = useAnalytics({ ...range, profileId }, { enabled: !waitingForList });

  const profileBySlug = useMemo(() => {
    const map = new Map<string, { archived: boolean }>();
    for (const profile of profiles.data ?? []) {
      map.set(profile.slug, { archived: profile.archivedAt !== null });
    }
    return map;
  }, [profiles.data]);

  // Elegir un perfil o quitar el filtro conserva `?dias=` (el hook conserva los demás parámetros).
  const clearFilter = () => setSelected(ALL_PROFILES);
  const profileGone = profileId !== undefined && isHttpError(analytics.error, 404);
  const soloThis = (id: string): string => {
    const next = new URLSearchParams(searchParams);
    next.set('perfil', id);
    return `?${next.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Visitas de personas en las vistas públicas de los perfiles curados. Las tuyas y las de bots se cuentan aparte, en «Por tipo»."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ProfileSelect
              profiles={profileList}
              value={selected}
              onChange={setSelected}
              disabled={profiles.isPending || profiles.isError}
            />
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger className="w-48" aria-label="Rango de fechas">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RANGE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <ApplicationsStrip />
      <IntegrationsNotice />
      <AiUsageNotice />

      {chosen && <ProfileStrip profile={chosen} onClear={clearFilter} />}

      {analytics.isPending && <LoadingRows rows={3} />}
      {analytics.isError &&
        (profileGone ? (
          // El perfil se borró entre la carga de la lista y la consulta (D6).
          <div
            role="alert"
            className="surface flex flex-col items-center gap-3 px-6 py-10 text-center"
          >
            <p className="font-semibold">Ese perfil ya no existe.</p>
            <Button
              variant="outline"
              onClick={() => {
                clearFilter();
                void client.invalidateQueries({ queryKey: adminKeys.curatedProfiles });
              }}
            >
              Ver todos los perfiles
            </Button>
          </div>
        ) : (
          <ErrorPanel message={analytics.error.message} onRetry={() => void analytics.refetch()} />
        ))}

      {analytics.data && (
        <div className="flex flex-col gap-6">
          <section
            aria-label="Totales"
            className={`grid grid-cols-1 gap-4 ${chosen ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}
          >
            <StatCard
              icon={Eye}
              label="Visitas en el rango"
              value={analytics.data.total}
              note={formatPeriodDelta(
                analytics.data.total,
                analytics.data.previous.total,
                Number(days),
              )}
            />
            {!chosen && (
              <StatCard
                icon={Users}
                label="Perfiles vistos"
                value={analytics.data.byProfile.length}
              />
            )}
            <StatCard icon={Globe} label="Idiomas" value={analytics.data.byLocale.length} />
          </section>

          {analytics.data.total === 0 ? (
            <>
              <EmptyState
                title={
                  chosen
                    ? 'Este perfil no tuvo visitas de personas en el rango.'
                    : 'Todavía no hay visitas'
                }
                description="Cuando alguien abra un perfil curado en el rango elegido, aparecerá acá."
              />
              {/* Con visitas propias o de bots el desglose igual explica por qué el total es 0. */}
              {hasAnyKind(analytics.data.byKind) && <KindTable byKind={analytics.data.byKind} />}
            </>
          ) : (
            <>
              {/* Sin `aria-labelledby`: la región enfocable de las barras lleva el nombre (landmark-unique). */}
              <div className="surface p-card">
                <h2 className="mb-4 font-semibold">Visitas por día</h2>
                <DayBars data={analytics.data.byDay} />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {!chosen && (
                  <section aria-labelledby="por-perfil" className="surface p-card">
                    <h2 id="por-perfil" className="mb-4 font-semibold">
                      Por perfil
                    </h2>
                    <ol className="flex flex-col gap-2">
                      {[...analytics.data.byProfile]
                        .sort((a, b) => b.views - a.views)
                        .map((row) => {
                          // Un archivado conserva sus visitas y sigue en la tabla, marcado
                          // (add-curated-profile-lifecycle, D8). Su link público ya no resuelve.
                          const known = profileBySlug.get(row.slug);
                          return (
                            <li key={row.profileId} className="flex items-center gap-3">
                              <span className="min-w-0 flex-1 truncate text-sm">
                                <Link
                                  to={`/admin/perfiles/${row.profileId}`}
                                  className="hover:text-brand-ink hover:underline"
                                >
                                  {row.slug}
                                </Link>
                                {known?.archived && (
                                  <Badge variant="outline" className="ml-2 text-text-muted">
                                    archivado
                                  </Badge>
                                )}
                              </span>
                              <Link
                                to={soloThis(row.profileId)}
                                aria-label={`Ver solo ${row.slug}`}
                                className="text-xs text-text-dim hover:text-brand-ink"
                              >
                                Solo este
                              </Link>
                              {!known?.archived && (
                                <Link
                                  to={profilePath(row.slug)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs text-text-dim hover:text-brand-ink"
                                >
                                  ver
                                </Link>
                              )}
                              <span className="w-10 text-right text-sm font-semibold tabular-nums">
                                {row.views}
                              </span>
                            </li>
                          );
                        })}
                    </ol>
                  </section>
                )}

                <section aria-labelledby="por-idioma" className="surface p-card">
                  <h2 id="por-idioma" className="mb-4 font-semibold">
                    Por idioma
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {analytics.data.byLocale.map((row) => (
                      <li key={row.locale} className="flex items-center gap-3">
                        <span className="flex-1 text-sm uppercase">{row.locale}</span>
                        <span className="text-sm font-semibold tabular-nums">{row.views}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* add-profile-content-admin, D5: el host del referrer, o directo / interno. */}
              <section aria-labelledby="por-origen" className="surface p-card">
                <h2 id="por-origen" className="mb-1 font-semibold">
                  Por origen
                </h2>
                <p className="mb-4 text-xs text-text-dim">
                  De dónde llegó cada visita según el navegador. «directo» es sin referencia (un
                  link pegado, un correo); «interno» es navegación dentro del propio sitio. En
                  producción casi siempre da «directo»: el sitio no reenvía el origen. Para saber
                  qué envío trajo una visita mirá <strong>Por enlace</strong> y{' '}
                  <strong>Por portal</strong>.
                </p>
                <ol className="flex flex-col gap-2">
                  {[...analytics.data.byReferrer]
                    .sort((a, b) => b.views - a.views)
                    .map((row) => (
                      <li key={row.referrer} className="flex items-center gap-3">
                        <span className="min-w-0 flex-1 truncate text-sm">{row.referrer}</span>
                        <span className="w-10 text-right text-sm font-semibold tabular-nums">
                          {row.views}
                        </span>
                      </li>
                    ))}
                </ol>
              </section>

              <ShareLinkTable total={analytics.data.total} rows={analytics.data.byShareLink} />
              <SourceTable total={analytics.data.total} rows={analytics.data.bySource} />

              <KindTable byKind={analytics.data.byKind} />
            </>
          )}
        </div>
      )}
    </>
  );
}

/** Etiqueta de cada tipo de visita; el `Record` obliga a cubrir los tres (change classify-profile-views). */
const KIND_LABELS: Record<ProfileViews['byKind'][number]['kind'], string> = {
  HUMAN: 'Personas',
  OWNER: 'Tus visitas',
  BOT: 'Bots',
};

const hasAnyKind = (byKind: ProfileViews['byKind']): boolean => byKind.some((row) => row.views > 0);

/** classify-profile-views, D8: cuántas visitas hubo de cada tipo y cuáles suman en el total. */
function KindTable({ byKind }: { byKind: ProfileViews['byKind'] }) {
  return (
    <section aria-labelledby="por-tipo" className="surface p-card">
      <h2 id="por-tipo" className="mb-1 font-semibold">
        Por tipo
      </h2>
      <p className="mb-4 text-xs text-text-dim">
        Solo las visitas de personas suman en el total y en las visitas de cada perfil. Las tuyas se
        reconocen por la sesión del panel; los bots, por su navegador.
      </p>
      <ul className="flex flex-col gap-2">
        {byKind.map((row) => (
          <li key={row.kind} className="flex items-center gap-3">
            <span className="min-w-0 flex-1 truncate text-sm">{KIND_LABELS[row.kind]}</span>
            <span className="w-10 text-right text-sm font-semibold tabular-nums">{row.views}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof Eye;
  label: string;
  value: number;
  /** Línea de texto bajo la etiqueta (la comparación con el período anterior). */
  note?: string;
}) {
  return (
    <div className="surface flex items-center gap-4 p-card">
      <span className="grid size-10 shrink-0 place-items-center rounded-theme-sm bg-bg-soft text-brand-ink">
        <Icon className="size-5" aria-hidden />
      </span>
      <div>
        <p className="text-2xl font-extrabold text-gradient">{value}</p>
        <p className="text-xs text-text-dim">{label}</p>
        {note && <p className="mt-0.5 text-xs text-text-muted">{note}</p>}
      </div>
    </div>
  );
}

/** Alto proporcional de la barra; mínimo visible (4 %) si hay visitas, 0 si no. */
function barPercent(views: number, max: number): number {
  return views > 0 ? Math.max(4, (views / max) * 100) : 0;
}

/** Barras verticales con la cifra siempre disponible como texto (accesibilidad). */
function DayBars({ data }: { data: { day: string; views: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.views));
  return (
    <div role="region" aria-label="Visitas por día" tabIndex={0} className="overflow-x-auto pb-1">
      <ol className="flex h-40 items-stretch gap-1">
        {data.map((row) => (
          <li
            key={row.day}
            className="flex h-full min-w-4 flex-1 flex-col items-center gap-1"
            title={`${formatDay(row.day)}: ${row.views}`}
          >
            <span className="text-xs text-text-dim tabular-nums">{row.views}</span>
            {/* El alto de la barra es un % de este contenedor (definido por flex-1). */}
            <div className="relative min-h-0 w-full flex-1" data-testid="day-bar-track">
              <div
                role="img"
                aria-label={`${formatDay(row.day)}: ${formatCount(row.views, { one: 'visita', other: 'visitas' })}`}
                className="absolute inset-x-0 bottom-0 rounded-t-sm bg-brand-gradient"
                style={{ height: `${barPercent(row.views, max)}%` }}
              />
            </div>
            <span className="text-xs whitespace-nowrap text-text-dim">{formatDay(row.day)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Visitas de personas que el desglose no cubre: el total menos lo atribuido (nunca negativo). */
const unattributed = (total: number, rows: { views: number }[]): number =>
  Math.max(0, total - rows.reduce((sum, row) => sum + row.views, 0));

/**
 * add-share-links, D9: visitas de personas por enlace de seguimiento. Las visitas sin enlace no
 * vienen en la lista: la última fila es el total menos lo atribuido.
 */
function ShareLinkTable({ total, rows }: { total: number; rows: ProfileViews['byShareLink'] }) {
  return (
    <section aria-labelledby="por-enlace" className="surface p-card">
      <h2 id="por-enlace" className="mb-1 font-semibold">
        Por enlace
      </h2>
      <p className="mb-4 text-xs text-text-dim">
        Qué enlace de seguimiento abrió cada persona. Revocar un enlace no borra sus visitas
        pasadas.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-text-muted">
          Todavía ninguna visita llegó por un enlace de seguimiento. Creá uno en la pestaña{' '}
          <strong>Publicación</strong> de un perfil y usá ese link al enviarlo.
        </p>
      ) : (
        <Table
          regionLabel="Visitas por enlace"
          caption="Visitas por enlace"
          captionHidden
          stickyHeader
          stackBelow
        >
          <TableHeader>
            <TableRow>
              <TableHead>Enlace</TableHead>
              <TableHead>Perfil</TableHead>
              <TableHead>Portal</TableHead>
              <TableHead className="text-right">Visitas</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.shareLinkId}>
                <TableCell
                  data-label="Enlace"
                  className="max-w-56 truncate @max-[36rem]:max-w-none @max-[36rem]:break-words"
                >
                  {row.label}
                  {row.revoked && (
                    <Badge variant="outline" className="ml-2 text-text-muted">
                      revocado
                    </Badge>
                  )}
                </TableCell>
                <TableCell data-label="Perfil">{row.slug}</TableCell>
                <TableCell data-label="Portal">{row.portal ?? '—'}</TableCell>
                <TableCell data-label="Visitas" className="text-right font-semibold tabular-nums">
                  {row.views}
                </TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell data-label="Enlace" className="text-text-muted">
                Sin enlace
              </TableCell>
              <TableCell className="@max-[36rem]:hidden" />
              <TableCell className="@max-[36rem]:hidden" />
              <TableCell data-label="Visitas" className="text-right font-semibold tabular-nums">
                {unattributed(total, rows)}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      )}
    </section>
  );
}

/** add-share-links, D9: visitas de personas por portal (el del enlace o el de `?src=`). */
function SourceTable({ total, rows }: { total: number; rows: ProfileViews['bySource'] }) {
  return (
    <section aria-labelledby="por-portal" className="surface p-card">
      <h2 id="por-portal" className="mb-1 font-semibold">
        Por portal
      </h2>
      <p className="mb-4 text-xs text-text-dim">
        El portal del enlace de seguimiento o el del link genérico (<code>?src=</code>). A
        diferencia de <strong>Por origen</strong>, no depende del referrer, que casi nunca llega.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-text-muted">
          Todavía ninguna visita trae un portal. Copiá un link por portal en la pestaña{' '}
          <strong>Publicación</strong> de un perfil.
        </p>
      ) : (
        <Table
          regionLabel="Visitas por portal"
          caption="Visitas por portal"
          captionHidden
          stickyHeader
          stackBelow
        >
          <TableHeader>
            <TableRow>
              <TableHead>Portal</TableHead>
              <TableHead className="text-right">Visitas</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.source}>
                <TableCell data-label="Portal">{row.source}</TableCell>
                <TableCell data-label="Visitas" className="text-right font-semibold tabular-nums">
                  {row.views}
                </TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell data-label="Portal" className="text-text-muted">
                Sin portal
              </TableCell>
              <TableCell data-label="Visitas" className="text-right font-semibold tabular-nums">
                {unattributed(total, rows)}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      )}
    </section>
  );
}
