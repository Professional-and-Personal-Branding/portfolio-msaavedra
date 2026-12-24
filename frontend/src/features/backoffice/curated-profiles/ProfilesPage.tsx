import {
  Archive,
  Copy,
  ExternalLink,
  Eye,
  FileSearch,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  Shield,
} from 'lucide-react';
import { useDeferredValue, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Label } from '@/shared/components/ui/label';
import { Switch } from '@/shared/components/ui/switch';
import { formatCount } from '@/shared/i18n/plural';
import { profilePath } from '@/shared/lib/profile-link';
import type { AdminCuratedProfile, Visibility } from '../shared/admin-types';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { FilterSelect } from '../shared/FilterSelect';
import { ListToolbar } from '../shared/ListToolbar';
import { NoResults } from '../shared/NoResults';
import { PageHeader } from '../shared/PageHeader';
import { RowDelete } from '../shared/RowDelete';
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { useClearParams } from '../shared/use-clear-params';
import { useSearchParamText } from '../shared/use-search-param-text';
import { useViewParam } from '../shared/use-view-param';
import { useApplications } from '../applications/use-applications-api';
import { useRowFocusAfterRemoval, type RowFocus } from '../shared/use-row-focus-after-removal';
import {
  notifyError,
  notifySuccess,
  useArchiveCuratedProfile,
  useCuratedProfilesAdmin,
  useCuratedProfilesHealth,
  useDeleteCuratedProfile,
  useDuplicateCuratedProfile,
  useShareLinks,
} from '../shared/use-admin-api';
import { IconButton } from '../shared/IconButton';
import type { CuratedProfileHealthSummary } from '../shared/admin-types';
import { HealthBadge } from './HealthBadge';
import {
  DEFAULT_PROFILE_STATE,
  filterProfiles,
  groupProfilesByRole,
  PROFILE_GROUP_OPTIONS,
  PROFILE_STATE_FILTERS,
  PROFILE_STATE_LABELS,
  type ProfileStateFilter,
} from './profile-list-filter';

const VISIBILITY_META: Record<Visibility, { label: string; icon: typeof Eye }> = {
  PUBLIC: { label: 'Público', icon: Eye },
  PRIVATE: { label: 'Privado', icon: Lock },
  PROTECTED: { label: 'Protegido', icon: Shield },
};

/** Listado de perfiles curados (spec `curated-profile-builder`). */
export function ProfilesPage() {
  const profiles = useCuratedProfilesAdmin();
  // Una sola petición para todo el listado; si falla, las filas quedan sin semáforo y sin aviso.
  const health = useCuratedProfilesHealth().data;
  const healthById = useMemo(() => new Map(health?.map((item) => [item.id, item]) ?? []), [health]);
  const remove = useDeleteCuratedProfile();
  const duplicate = useDuplicateCuratedProfile();
  const archive = useArchiveCuratedProfile();
  const navigate = useNavigate();

  // Estado de la lista en la URL (D2 de `add-admin-list-toolbar`): `?q=`, `?estado=` y `?agrupar=`.
  const [query, setQuery] = useSearchParamText('q');
  const [estado, setEstado] = useViewParam<ProfileStateFilter>(
    'estado',
    PROFILE_STATE_FILTERS,
    DEFAULT_PROFILE_STATE,
    { omitFallback: true },
  );
  const [agrupar, setAgrupar] = useViewParam('agrupar', PROFILE_GROUP_OPTIONS, 'no', {
    omitFallback: true,
  });
  const clearFilters = useClearParams(['q', 'estado']);
  const deferredQuery = useDeferredValue(query);
  const all = profiles.data;
  const visible = useMemo(
    () => (all ? filterProfiles(all, { q: deferredQuery, estado }) : []),
    [all, deferredQuery, estado],
  );
  const groups = useMemo(
    () => (agrupar === 'rol' ? groupProfilesByRole(visible) : []),
    [agrupar, visible],
  );
  const archivedCount = all?.filter((profile) => profile.archivedAt !== null).length ?? 0;
  const groupingId = useId();

  // Foco después de borrar o archivar desde el diálogo (D9 de `add-safe-delete-with-impact`).
  const emptyAction = useRef<HTMLButtonElement>(null);
  const rowIds = useMemo(
    () =>
      (agrupar === 'rol' ? groups.flatMap((group) => group.profiles) : visible).map(
        (profile) => profile.id,
      ),
    [agrupar, groups, visible],
  );
  const focus = useRowFocusAfterRemoval(rowIds, () => emptyAction.current);

  const rowActions = (profile: AdminCuratedProfile) => ({
    health: healthById.get(profile.id),
    focus,
    deleting: remove.isPending && remove.variables === profile.id,
    // Con *Activos*, archivar saca la fila de la lista: el foco pasa a la vecina.
    archiveLeavesList: estado === 'activos',
    onDelete: () =>
      remove.mutate(profile.id, {
        onSuccess: () => notifySuccess('Perfil borrado'),
        onError: (error) => {
          focus.cancelRemoval(profile.id);
          notifyError(error, 'No se pudo borrar');
        },
      }),
    onArchive: () =>
      archive.mutate(
        { id: profile.id, archive: true },
        {
          onSuccess: () => notifySuccess(`${profile.title.es} quedó archivado.`),
          onError: (error) => notifyError(error, 'No se pudo archivar'),
        },
      ),
    onDuplicate: () =>
      duplicate.mutate(profile.id, {
        onSuccess: (copy) => {
          notifySuccess(`Duplicado como /${copy.slug}: privado hasta que lo publiques`);
          void navigate(`/admin/perfiles/${copy.id}`);
        },
        onError: (error) => notifyError(error, 'No se pudo duplicar'),
      }),
  });

  return (
    <>
      <PageHeader
        title="Perfiles curados"
        description="Cada perfil es una vista filtrada del portafolio, con su propio link para compartir."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => void navigate('/admin/perfiles/desde-vacante')}
            >
              <FileSearch aria-hidden />
              Desde una vacante
            </Button>
            <Button onClick={() => void navigate('/admin/perfiles/nuevo')}>
              <Plus aria-hidden />
              Nuevo perfil
            </Button>
          </>
        }
      />

      {profiles.isPending && <LoadingRows />}
      {profiles.isError && (
        <ErrorPanel message={profiles.error.message} onRetry={() => void profiles.refetch()} />
      )}
      {profiles.data?.length === 0 && (
        <EmptyState
          title="Todavía no hay perfiles curados"
          description="Creá el primero para generar un link a medida de una vacante."
          action={
            <Button ref={emptyAction} onClick={() => void navigate('/admin/perfiles/nuevo')}>
              <Plus aria-hidden />
              Nuevo perfil
            </Button>
          }
        />
      )}

      {all && all.length > 0 && (
        <div className="flex flex-col gap-4">
          <ListToolbar
            searchLabel="Buscar perfiles"
            placeholder="Título, slug, tipo de rol…"
            query={query}
            onQueryChange={setQuery}
            count={{
              shown: visible.length,
              total: all.length,
              noun: { one: 'perfil', other: 'perfiles' },
            }}
          >
            <FilterSelect
              label="Mostrar"
              value={estado}
              options={PROFILE_STATE_FILTERS.map((value) => ({
                value,
                label: PROFILE_STATE_LABELS[value],
              }))}
              onChange={setEstado}
            />
            <div className="flex items-center gap-2">
              <Switch
                id={groupingId}
                checked={agrupar === 'rol'}
                onCheckedChange={(checked) => setAgrupar(checked ? 'rol' : 'no')}
              />
              <Label htmlFor={groupingId}>Agrupar por tipo de rol</Label>
            </div>
          </ListToolbar>

          {visible.length === 0 ? (
            <NoResults
              query={query}
              hint={
                estado === 'activos' && archivedCount > 0
                  ? `Hay ${formatCount(archivedCount, { one: 'archivado', other: 'archivados' })}: elegí Archivados en Mostrar.`
                  : undefined
              }
              onClear={clearFilters}
            />
          ) : agrupar === 'rol' ? (
            <div className="flex flex-col gap-6">
              {groups.map((group, index) => {
                const headingId = `${groupingId}-grupo-${index}`;
                return (
                  <section key={group.roleType ?? 'sin-rol'} aria-labelledby={headingId}>
                    <h2 id={headingId} className="mb-2 font-semibold text-brand-2-ink">
                      {group.roleType ?? 'Sin tipo de rol'} · {group.profiles.length}
                    </h2>
                    <ul className="flex flex-col gap-2">
                      {group.profiles.map((profile) => (
                        <ProfileRow key={profile.id} profile={profile} {...rowActions(profile)} />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {visible.map((profile) => (
                <ProfileRow key={profile.id} profile={profile} {...rowActions(profile)} />
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

interface ProfileRowProps {
  profile: AdminCuratedProfile;
  health: CuratedProfileHealthSummary | undefined;
  focus: RowFocus;
  deleting: boolean;
  archiveLeavesList: boolean;
  onDelete: () => void;
  onArchive: () => void;
  onDuplicate: () => void;
}

/**
 * Lo que se pierde al borrar un perfil (D7 de `add-safe-delete-with-impact`): visitas, enlaces de
 * seguimiento activos y postulaciones que quedan sin perfil. Se monta con el diálogo abierto, así
 * que los datos se piden recién entonces; si fallan, **Borrar** sigue habilitado.
 */
function ProfileLossDetails({ profile }: { profile: AdminCuratedProfile }) {
  const links = useShareLinks(profile.id, { staleTime: 0 });
  const applications = useApplications(undefined, { staleTime: 0 });
  if (links.isError || applications.isError) {
    return <p>No se pudo comprobar los enlaces y las postulaciones.</p>;
  }
  if (!links.data || !applications.data) return <p>Buscando enlaces y postulaciones…</p>;

  const activeLinks = links.data.filter((link) => link.revokedAt === null).length;
  const linked = applications.data.filter(
    (application) => application.curatedProfileId === profile.id,
  ).length;
  const lost = [
    profile.views > 0
      ? formatCount(profile.views, { one: 'visita registrada', other: 'visitas registradas' })
      : null,
    activeLinks > 0
      ? formatCount(activeLinks, {
          one: 'enlace de seguimiento activo',
          other: 'enlaces de seguimiento activos',
        })
      : null,
  ].filter((part): part is string => part !== null);
  const clauses = [
    lost.length > 0 ? `Se pierden ${lost.join(' y ')}` : null,
    linked > 0
      ? `${formatCount(linked, { one: 'postulación queda', other: 'postulaciones quedan' })} sin perfil vinculado`
      : null,
  ].filter((part): part is string => part !== null);
  return clauses.length > 0 ? <p>{clauses.join('; ')}.</p> : null;
}

function ProfileRow({
  profile,
  health,
  focus,
  deleting,
  archiveLeavesList,
  onDelete,
  onArchive,
  onDuplicate,
}: ProfileRowProps) {
  const [duplicating, setDuplicating] = useState(false);
  const meta = VISIBILITY_META[profile.visibility];
  return (
    <li className="surface flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {profile.title.es}
          <Badge variant="outline" className="gap-1">
            <meta.icon className="size-3" aria-hidden />
            {meta.label}
          </Badge>
          {profile.archivedAt && (
            <Badge variant="outline" className="gap-1 text-text-muted">
              <Archive className="size-3" aria-hidden />
              Archivado
            </Badge>
          )}
          {!profile.archivedAt && health && <HealthBadge health={health} />}
          {!profile.listed && (
            <Badge variant="outline" className="gap-1 text-text-muted">
              <EyeOff className="size-3" aria-hidden />
              No enumerado
            </Badge>
          )}
        </p>
        <p className="truncate text-sm text-text-muted">
          /{profile.slug}
          {profile.roleType?.es ? ` · ${profile.roleType.es}` : ''}
          {profile.techFocus ? ` · ${profile.techFocus}` : ''}
        </p>
      </div>

      <span className="text-xs text-text-dim">
        {formatCount(profile.views, { one: 'visita', other: 'visitas' })}
      </span>

      <IconButton asChild variant="outline" label={`Abrir ${profile.slug} en el portafolio`}>
        <Link to={profilePath(profile.slug)} target="_blank" rel="noreferrer">
          <ExternalLink aria-hidden />
        </Link>
      </IconButton>

      <IconButton asChild variant="outline" label={`Editar ${profile.slug}`}>
        <Link to={`/admin/perfiles/${profile.id}`}>
          <Pencil aria-hidden />
        </Link>
      </IconButton>

      <RowDelete
        rowId={profile.id}
        name={profile.slug}
        focus={focus}
        title="Borrar perfil curado"
        description={`Se borrará "${profile.title.es}" (/${profile.slug}). Esta acción no se puede deshacer.${profile.archivedAt ? '' : ' Para retirarlo sin perder nada, archivalo: el link deja de funcionar y las visitas, los enlaces y las postulaciones se conservan; se puede desarchivar.'}`}
        details={<ProfileLossDetails profile={profile} />}
        deleting={deleting}
        secondary={
          profile.archivedAt
            ? undefined
            : {
                label: 'Archivar en su lugar',
                onSelect: onArchive,
                leavesList: archiveLeavesList,
              }
        }
        items={[{ label: 'Duplicar', icon: Copy, onSelect: () => setDuplicating(true) }]}
        onConfirm={onDelete}
      >
        <ConfirmDialog
          tone="neutral"
          open={duplicating}
          onOpenChange={setDuplicating}
          title="Duplicar perfil curado"
          description={`Se crea una copia de "${profile.title.es}" con toda su configuración. Nace privada y sin enumerar, sin token ni visitas, y se abre para que la ajustes.`}
          confirmLabel="Duplicar"
          onConfirm={onDuplicate}
        />
      </RowDelete>
    </li>
  );
}
