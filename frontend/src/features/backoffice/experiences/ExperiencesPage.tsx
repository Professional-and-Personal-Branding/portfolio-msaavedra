import { CircleDot, Pencil, Plus } from 'lucide-react';
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import type { AdminExperience, CreateExperienceBody } from '../shared/admin-types';
import { FilterSelect } from '../shared/FilterSelect';
import { HiddenBadge } from '../shared/HiddenBadge';
import { MoveHandle, MoveStatus } from '../shared/MoveHandle';
import { ListToolbar } from '../shared/ListToolbar';
import { NoResults } from '../shared/NoResults';
import { PageHeader } from '../shared/PageHeader';
import { RowDelete } from '../shared/RowDelete';
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { useClearParams } from '../shared/use-clear-params';
import { useEditParam } from '../shared/use-edit-param';
import { useMoveMode } from '../shared/use-move-mode';
import { useReorderPending } from '../shared/use-reorder-mutation';
import { useRowFocusAfterRemoval } from '../shared/use-row-focus-after-removal';
import { VisibilitySwitch } from '../shared/VisibilitySwitch';
import { useSearchParamText } from '../shared/use-search-param-text';
import { useViewParam } from '../shared/use-view-param';
import {
  notifyError,
  notifySuccess,
  useDeleteExperience,
  useExperiences,
  useReorderExperiences,
  useSaveExperience,
  useSetExperienceVisibility,
} from '../shared/use-admin-api';
import { ExperienceForm } from './ExperienceForm';
import { groupTiedExperiences } from './experience-tie-groups';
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

/** Leyenda de D9: el orden público es cronológico y `order` solo desempata el mismo mes. */
const ORDER_LEGEND =
  'El portafolio ordena las experiencias por fecha de inicio, de la más reciente a la más antigua. Mover solo cambia el orden entre las que empiezan el mismo mes.';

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

  // Visibilidad y orden desde la fila (add-inline-visibility-and-reorder).
  const setVisibility = useSetExperienceVisibility();
  const reorder = useReorderExperiences();
  const reorderPending = useReorderPending();
  const move = useMoveMode({ onCommit: (_scope, ids) => reorder.mutate({ ids }) });
  // Con una búsqueda o un filtro la lista es un subconjunto: no se reordena (D8).
  const filtering = query.trim() !== '' || estado !== DEFAULT_EXPERIENCE_STATE;
  const tiedGroups = useMemo(() => (all ? groupTiedExperiences(all) : []), [all]);
  const groupOf = useMemo(() => {
    const byId = new Map<string, (typeof tiedGroups)[number]>();
    for (const group of tiedGroups) {
      for (let index = group.from; index <= group.to; index += 1) byId.set(all![index]!.id, group);
    }
    return byId;
  }, [all, tiedGroups]);
  const allIds = useMemo(() => (all ?? []).map((experience) => experience.id), [all]);
  const rows = filtering ? visible : move.orderFor('experiences', visible);
  const { cancel: cancelMove, session: moveSession } = move;
  useEffect(() => {
    if (filtering && moveSession) cancelMove();
  }, [filtering, moveSession, cancelMove]);

  // Al salir una fila del filtro por su Switch, el foco pasa a la vecina (o a la búsqueda).
  const containerRef = useRef<HTMLDivElement>(null);
  const switches = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<{ id?: string } | null>(null);
  useLayoutEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const element = target.id ? switches.current.get(target.id) : undefined;
    (
      element ?? containerRef.current?.querySelector<HTMLInputElement>('input[type="search"]')
    )?.focus();
  }, [visible]);

  // Foco después de borrar u ocultar desde el diálogo (D9 de `add-safe-delete-with-impact`).
  const emptyAction = useRef<HTMLButtonElement>(null);
  const rowIds = useMemo(() => visible.map((experience) => experience.id), [visible]);
  const rowFocus = useRowFocusAfterRemoval(
    rowIds,
    () =>
      emptyAction.current ??
      containerRef.current?.querySelector<HTMLInputElement>('input[type="search"]'),
  );

  const changeVisibility = (experience: AdminExperience, next: boolean) => {
    const leavesFilter = (estado === 'visibles' && !next) || (estado === 'ocultas' && next);
    if (leavesFilter) {
      const index = visible.findIndex((candidate) => candidate.id === experience.id);
      const neighbor = visible[index + 1] ?? visible[index - 1];
      pendingFocus.current = { id: neighbor?.id };
      move.announce(
        `${experience.company} quedó ${next ? 'visible' : 'oculta'} y salió del filtro`,
      );
    }
    setVisibility.setVisible({ id: experience.id, visible: next, name: experience.company });
  };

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
      onSuccess: () => {
        notifySuccess('Experiencia borrada');
        move.announce(`${experience.company} se borró.`);
      },
      onError: (error) => {
        rowFocus.cancelRemoval(experience.id);
        notifyError(error, 'No se pudo borrar');
      },
    });
  };

  // «Ocultar en su lugar»: el mismo `PATCH { visible: false }` del Switch; el aviso espera su éxito.
  const hideInstead = (experience: AdminExperience) =>
    setVisibility.setVisible({ id: experience.id, visible: false, name: experience.company }, () =>
      notifySuccess(
        `${experience.company} quedó oculta. No se borró nada; volvé a mostrarla con su interruptor.`,
      ),
    );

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
            <Button ref={emptyAction} onClick={newExperience}>
              <Plus aria-hidden />
              Nueva experiencia
            </Button>
          }
        />
      )}

      {all && all.length > 0 && <p className="text-sm text-text-muted">{ORDER_LEGEND}</p>}

      {all && all.length > 0 && (
        <div ref={containerRef} className="flex flex-col gap-4">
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
          <MoveStatus message={move.announcement} />
          {filtering && (
            <p className="text-sm text-text-dim">Limpiá la búsqueda y los filtros para reordenar</p>
          )}
          {visible.length === 0 ? (
            <NoResults query={query} onClear={clearFilters} />
          ) : (
            <ul className="flex flex-col gap-2">
              {rows.map((experience) => {
                const group = filtering ? undefined : groupOf.get(experience.id);
                return (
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

                    <VisibilitySwitch
                      name={experience.company}
                      visible={experience.visible}
                      disabled={setVisibility.isPending(experience.id)}
                      onChange={(next) => changeVisibility(experience, next)}
                      switchRef={(element) => {
                        if (element) switches.current.set(experience.id, element);
                        else switches.current.delete(experience.id);
                      }}
                    />

                    {group && (
                      <MoveHandle
                        move={move}
                        scope="experiences"
                        id={experience.id}
                        name={experience.company}
                        ids={allIds}
                        range={[group.from, group.to]}
                        groupLabel={group.startDate.slice(0, 7)}
                        disabled={reorderPending}
                      />
                    )}

                    <IconButton
                      variant="outline"
                      size="icon-sm"
                      label={`Editar ${experience.company}`}
                      onClick={() => openEdit(experience)}
                    >
                      <Pencil aria-hidden />
                    </IconButton>

                    <RowDelete
                      rowId={experience.id}
                      name={experience.company}
                      focus={rowFocus}
                      title="Borrar experiencia"
                      description={`Se borrará "${experience.role.es}" en ${experience.company}. Esta acción no se puede deshacer.`}
                      impact={{ kind: 'experience', ids: [experience.id] }}
                      deleting={remove.isPending && remove.variables === experience.id}
                      hide={{
                        visible: experience.visible,
                        onHide: () => hideInstead(experience),
                        leavesList: estado === 'visibles',
                      }}
                      onConfirm={() => handleDelete(experience)}
                    />
                  </li>
                );
              })}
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
