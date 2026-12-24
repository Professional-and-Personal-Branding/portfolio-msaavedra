import { CircleDot, Pencil, Plus, Trash2 } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import type { AdminExperience, CreateExperienceBody } from '../shared/admin-types';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { FilterSelect } from '../shared/FilterSelect';
import { HiddenBadge } from '../shared/HiddenBadge';
import { ListToolbar } from '../shared/ListToolbar';
import { NoResults } from '../shared/NoResults';
import { PageHeader } from '../shared/PageHeader';
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { useClearParams } from '../shared/use-clear-params';
import { useEditParam } from '../shared/use-edit-param';
import { useSearchParamText } from '../shared/use-search-param-text';
import { useViewParam } from '../shared/use-view-param';
import {
  notifyError,
  notifySuccess,
  useDeleteExperience,
  useExperiences,
  useSaveExperience,
} from '../shared/use-admin-api';
import { ExperienceForm } from './ExperienceForm';
import { toFormValues, type ExperienceFormValues } from './experience-form';
import { IconButton } from '../shared/IconButton';
import { StatusBadge } from '../shared/StatusBadge';
import {
  DEFAULT_EXPERIENCE_STATE,
  EXPERIENCE_STATE_FILTERS,
  EXPERIENCE_STATE_LABELS,
  filterExperiences,
  type ExperienceStateFilter,
} from './experience-list-filter';

interface Editing {
  id?: string;
  values?: ExperienceFormValues;
  title: string;
}

/** CRUD visual de experiencias (spec `admin-content-management`). */
export function ExperiencesPage() {
  const experiences = useExperiences();
  const save = useSaveExperience();
  const remove = useDeleteExperience();
  const [editing, setEditing] = useState<Editing | null>(null);

  // Estado de la lista en la URL (D2 de `add-admin-list-toolbar`): `?q=` y `?estado=`.
  const [query, setQuery] = useSearchParamText('q');
  const [estado, setEstado] = useViewParam<ExperienceStateFilter>(
    'estado',
    EXPERIENCE_STATE_FILTERS,
    DEFAULT_EXPERIENCE_STATE,
    { omitFallback: true },
  );
  const clearFilters = useClearParams(['q', 'estado']);
  const deferredQuery = useDeferredValue(query);
  const all = experiences.data;
  const visible = useMemo(
    () => (all ? filterExperiences(all, { q: deferredQuery, estado }) : []),
    [all, deferredQuery, estado],
  );

  const openEdit = (experience: AdminExperience) =>
    setEditing({
      id: experience.id,
      values: toFormValues(experience),
      title: `Editar ${experience.company}`,
    });
  // `?editar=<id>` (enlace «Abrir» de la pantalla Revisión).
  useEditParam({
    ready: experiences.isSuccess,
    find: (id) => experiences.data?.find((experience) => experience.id === id),
    onFound: openEdit,
  });

  const handleSubmit = (body: CreateExperienceBody) => {
    save.mutate(
      { id: editing?.id, body },
      {
        onSuccess: () => {
          notifySuccess(editing?.id ? 'Experiencia actualizada' : 'Experiencia creada');
          setEditing(null);
        },
        onError: (error) => notifyError(error),
      },
    );
  };

  const handleDelete = (experience: AdminExperience) => {
    remove.mutate(experience.id, {
      onSuccess: () => notifySuccess('Experiencia borrada'),
      onError: (error) => notifyError(error, 'No se pudo borrar'),
    });
  };

  const newExperience = () => setEditing({ title: 'Nueva experiencia' });

  return (
    <>
      <PageHeader
        title="Experiencias"
        description="Trayectoria laboral que alimenta la vista pública y los perfiles curados."
        actions={
          <Button onClick={newExperience}>
            <Plus aria-hidden />
            Nueva experiencia
          </Button>
        }
      />

      {experiences.isPending && <LoadingRows />}
      {experiences.isError && (
        <ErrorPanel
          message={experiences.error.message}
          onRetry={() => void experiences.refetch()}
        />
      )}

      {experiences.data?.length === 0 && (
        <EmptyState
          title="Todavía no hay experiencias"
          description="Creá la primera para empezar."
          action={
            <Button onClick={newExperience}>
              <Plus aria-hidden />
              Nueva experiencia
            </Button>
          }
        />
      )}

      {all && all.length > 0 && (
        <div className="flex flex-col gap-4">
          <ListToolbar
            searchLabel="Buscar experiencias"
            placeholder="Empresa, rol, tecnología…"
            query={query}
            onQueryChange={setQuery}
            count={{
              shown: visible.length,
              total: all.length,
              noun: { one: 'experiencia', other: 'experiencias' },
            }}
          >
            <FilterSelect
              label="Mostrar"
              value={estado}
              options={EXPERIENCE_STATE_FILTERS.map((value) => ({
                value,
                label: EXPERIENCE_STATE_LABELS[value],
              }))}
              onChange={setEstado}
            />
          </ListToolbar>
          {visible.length === 0 ? (
            <NoResults query={query} onClear={clearFilters} />
          ) : (
            <ul className="flex flex-col gap-2">
              {visible.map((experience) => (
                <li
                  key={experience.id}
                  data-visible={experience.visible}
                  className={`${experience.visible ? 'surface' : 'surface-hidden'} flex flex-wrap items-center gap-3 px-4 py-3`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {experience.role.es}
                      {experience.current && (
                        <StatusBadge icon={CircleDot} tone="success" label="Actual" />
                      )}
                      {!experience.visible && <HiddenBadge feminine />}
                    </p>
                    <p className="truncate text-sm text-text-muted">
                      {experience.company} · {experience.startDate.slice(0, 7)} —{' '}
                      {experience.endDate ? experience.endDate.slice(0, 7) : 'presente'}
                    </p>
                    {experience.tags.length > 0 && (
                      <p className="mt-1 truncate text-xs text-text-dim">
                        {experience.tags.join(' · ')}
                      </p>
                    )}
                  </div>

                  <span className="text-xs text-text-dim">orden {experience.order}</span>

                  <IconButton
                    variant="outline"
                    size="icon-sm"
                    label={`Editar ${experience.company}`}
                    onClick={() => openEdit(experience)}
                  >
                    <Pencil aria-hidden />
                  </IconButton>

                  <ConfirmDialog
                    tone="destructive"
                    trigger={
                      <IconButton
                        variant="outline"
                        size="icon-sm"
                        label={`Borrar ${experience.company}`}
                      >
                        <Trash2 aria-hidden />
                      </IconButton>
                    }
                    title="Borrar experiencia"
                    description={`Se borrará "${experience.role.es}" en ${experience.company}. Esta acción no se puede deshacer.`}
                    onConfirm={() => handleDelete(experience)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {editing && (
        <ExperienceForm
          key={editing.id ?? 'new'}
          open
          title={editing.title}
          initialValues={editing.values}
          saving={save.isPending}
          onSubmit={handleSubmit}
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
    </>
  );
}
