import { Eye, Link2, Users } from 'lucide-react';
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
import { DashboardAlerts, TodayStrip } from './DashboardAlerts';
import { KpiTile } from '../shared/KpiTile';
import { RankBar } from '../shared/RankBar';
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { adminKeys, useAnalytics, useCuratedProfilesAdmin } from '../shared/use-admin-api';
import { useViewParam } from '../shared/use-view-param';
import type { ProfileViews } from '../shared/admin-types';
import { formatPeriodDelta } from './period-delta';
import { ALL_PROFILES, ProfileSelect, ProfileStrip } from './ProfileFilter';
import { groupByIsoWeek, WEEKLY_THRESHOLD_DAYS } from './group-by-week';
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

  // Con más de 45 días las barras suman por semana (D6): cientos de barras diarias no se leen.
  const weekly = Number(days) > WEEKLY_THRESHOLD_DAYS;
  const profilesByViews = useMemo(
    () => [...(analytics.data?.byProfile ?? [])].sort((a, b) => b.views - a.views),
    [analytics.data],
  );
  const maxProfileViews = Math.max(1, ...profilesByViews.map((row) => row.views));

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

      <div className="mb-6 flex flex-col gap-4 empty:hidden">
        <DashboardAlerts />
        <TodayStrip />
      </div>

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
            <KpiTile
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
              <KpiTile
                icon={Users}
                label="Perfiles vistos"
                value={analytics.data.byProfile.length}
              />
            )}
            <KpiTile
              icon={Link2}
              label="Visitas atribuidas"
              value={analytics.data.byShareLink.reduce((sum, row) => sum + row.views, 0)}
            />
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
              {/* Lo que más se usa va arriba: de qué enlace y de qué portal llegó cada persona. */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <ShareLinkTable total={analytics.data.total} rows={analytics.data.byShareLink} />
                <SourceTable total={analytics.data.total} rows={analytics.data.bySource} />
              </div>

              {/* Sin `aria-labelledby`: la región enfocable de las barras lleva el nombre (landmark-unique). */}
              <div className="surface p-card">
                <h2 className="mb-4 font-semibold">
                  {weekly ? 'Visitas por semana' : 'Visitas por día'}
                </h2>
                <DayBars data={analytics.data.byDay} weekly={weekly} />
              </div>

              {!chosen && (
                <section aria-labelledby="por-perfil" className="surface p-card">
                  <h2 id="por-perfil" className="mb-4 font-semibold">
                    Por perfil
                  </h2>
                  <ol className="flex flex-col gap-1">
                    {profilesByViews.map((row) => {
                      // Un archivado conserva sus visitas y sigue en la tabla, marcado
                      // (add-curated-profile-lifecycle, D8). Su link público ya no resuelve.
                      const known = profileBySlug.get(row.slug);
                      return (
                        <RankBar key={row.profileId} value={row.views} max={maxProfileViews}>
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
                            className="text-xs text-brand-ink underline-offset-2 hover:underline"
                          >
                            Solo este
                          </Link>
                          {!known?.archived && (
                            <Link
                              to={profilePath(row.slug)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-brand-ink underline-offset-2 hover:underline"
                            >
                              ver
                            </Link>
                          )}
                        </RankBar>
                      );
                    })}
                  </ol>
                </section>
              )}

              {/* Detalle: origen, idioma y tipo, visibles (D6: sin esconderlos en pestañas). */}
              <section aria-labelledby="detalle" className="flex flex-col gap-4">
                <h2 id="detalle" className="font-semibold">
                  Detalle
                </h2>
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                  {/* add-profile-content-admin, D5: el host del referrer, o directo / interno. */}
                  <section aria-labelledby="por-origen" className="surface p-card">
                    <h3 id="por-origen" className="mb-1 font-semibold">
                      Por origen
                    </h3>
                    <p className="mb-4 text-xs text-text-dim">
                      De dónde llegó cada visita según el navegador. «directo» es sin referencia (un
                      link pegado, un correo); «interno» es navegación dentro del propio sitio. En
                      producción casi siempre da «directo»: el sitio no reenvía el origen. Para
                      saber qué envío trajo una visita mirá <strong>Por enlace</strong> y{' '}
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

                  <section aria-labelledby="por-idioma" className="surface p-card">
                    <h3 id="por-idioma" className="mb-4 font-semibold">
                      Por idioma
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {analytics.data.byLocale.map((row) => (
                        <li key={row.locale} className="flex items-center gap-3">
                          <span className="flex-1 text-sm uppercase">{row.locale}</span>
                          <span className="text-sm font-semibold tabular-nums">{row.views}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <KindTable byKind={analytics.data.byKind} level={3} />
                </div>
              </section>
            </>
          )}

          <HowItIsCounted />
        </div>
      )}
    </>
  );
}

/** «¿Cómo se cuenta?»: la explicación ampliada; las líneas de cada tabla siguen visibles aparte. */
function HowItIsCounted() {
  return (
    <details className="surface p-card text-sm">
      <summary className="cursor-pointer font-semibold">¿Cómo se cuenta?</summary>
      <dl className="mt-3 flex flex-col gap-3 text-text-muted">
        <div>
          <dt className="font-semibold text-text">Personas</dt>
          <dd>
            Solo las visitas de personas suman en el total, en las visitas de cada perfil y en «Por
            enlace» y «Por portal».
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-text">Tus visitas</dt>
          <dd>
            Las que hacés con la sesión del panel abierta: se registran aparte y no inflan las
            cifras.
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-text">Bots</dt>
          <dd>
            Rastreadores y previsualizadores de enlaces, reconocidos por su navegador: también se
            cuentan aparte.
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-text">Referrer</dt>
          <dd>
            «Por origen» usa el sitio de donde dice venir el navegador; casi siempre llega vacío
            («directo»).
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-text">Portales</dt>
          <dd>
            «Por portal» usa el del enlace de seguimiento (<code>?via=</code>) o el del link
            genérico (<code>?src=</code>), que no depende del referrer.
          </dd>
        </div>
      </dl>
    </details>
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
function KindTable({ byKind, level = 2 }: { byKind: ProfileViews['byKind']; level?: 2 | 3 }) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section aria-labelledby="por-tipo" className="surface p-card">
      <Heading id="por-tipo" className="mb-1 font-semibold">
        Por tipo
      </Heading>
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

/** Alto proporcional de la barra; mínimo visible (4 %) si hay visitas, 0 si no. */
function barPercent(views: number, max: number): number {
  return views > 0 ? Math.max(4, (views / max) * 100) : 0;
}

/** Barras verticales con la cifra siempre disponible como texto (accesibilidad). */
function DayBars({ data, weekly }: { data: { day: string; views: number }[]; weekly: boolean }) {
  // Cada barra: su clave, su rótulo corto y el texto largo para el lector de pantalla y el `title`.
  const bars = weekly
    ? groupByIsoWeek(data).map((week) => ({
        key: week.weekStart,
        short: formatDay(week.weekStart),
        full: `Semana del ${formatDay(week.weekStart)}`,
        views: week.views,
      }))
    : data.map((row) => ({
        key: row.day,
        short: formatDay(row.day),
        full: formatDay(row.day),
        views: row.views,
      }));
  const max = Math.max(1, ...bars.map((bar) => bar.views));
  return (
    <div
      role="region"
      aria-label={weekly ? 'Visitas por semana' : 'Visitas por día'}
      tabIndex={0}
      className="overflow-x-auto pb-1"
    >
      <ol className="flex h-40 items-stretch gap-1">
        {bars.map((bar) => (
          <li
            key={bar.key}
            className="flex h-full min-w-4 flex-1 flex-col items-center gap-1"
            title={`${bar.full}: ${bar.views}`}
          >
            <span className="text-xs text-text-dim tabular-nums">{bar.views}</span>
            {/* El alto de la barra es un % de este contenedor (definido por flex-1). */}
            <div className="relative min-h-0 w-full flex-1" data-testid="day-bar-track">
              <div
                role="img"
                aria-label={`${bar.full}: ${formatCount(bar.views, { one: 'visita', other: 'visitas' })}`}
                className="absolute inset-x-0 bottom-0 rounded-t-sm bg-brand"
                style={{ height: `${barPercent(bar.views, max)}%` }}
              />
            </div>
            <span className="text-xs whitespace-nowrap text-text-dim">{bar.short}</span>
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
