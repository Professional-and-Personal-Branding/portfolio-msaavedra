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
  Trash2,
} from 'lucide-react';
import { useDeferredValue, useId, useMemo } from 'react';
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
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { useClearParams } from '../shared/use-clear-params';
import { useSearchParamText } from '../shared/use-search-param-text';
import { useViewParam } from '../shared/use-view-param';
import {
  notifyError,
  notifySuccess,
  useCuratedProfilesAdmin,
  useDeleteCuratedProfile,
  useDuplicateCuratedProfile,
} from '../shared/use-admin-api';
import { IconButton } from '../shared/IconButton';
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
  const remove = useDeleteCuratedProfile();
  const duplicate = useDuplicateCuratedProfile();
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

  const rowActions = (profile: AdminCuratedProfile) => ({
    onDelete: () =>
      remove.mutate(profile.id, {
        onSuccess: () => notifySuccess('Perfil borrado'),
        onError: (error) => notifyError(error, 'No se pudo borrar'),
      }),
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
            <Button onClick={() => void navigate('/admin/perfiles/nuevo')}>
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
  onDelete: () => void;
  onDuplicate: () => void;
}

function ProfileRow({ profile, onDelete, onDuplicate }: ProfileRowProps) {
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

      <ConfirmDialog
        tone="neutral"
        trigger={
          <IconButton variant="outline" size="icon-sm" label={`Duplicar ${profile.slug}`}>
            <Copy aria-hidden />
          </IconButton>
        }
        title="Duplicar perfil curado"
        description={`Se crea una copia de "${profile.title.es}" con toda su configuración. Nace privada y sin enumerar, sin token ni visitas, y se abre para que la ajustes.`}
        confirmLabel="Duplicar"
        onConfirm={onDuplicate}
      />

      <ConfirmDialog
        tone="destructive"
        trigger={
          <IconButton variant="outline" size="icon-sm" label={`Borrar ${profile.slug}`}>
            <Trash2 aria-hidden />
          </IconButton>
        }
        title="Borrar perfil curado"
        description={`Se borrará "${profile.title.es}" (/${profile.slug}) y ${profile.views === 1 ? 'su' : 'sus'} ${formatCount(profile.views, { one: 'visita registrada', other: 'visitas registradas' })}. Para retirarlo conservando las visitas, archivalo desde su pestaña Publicación.`}
        onConfirm={onDelete}
      />
    </li>
  );
}
