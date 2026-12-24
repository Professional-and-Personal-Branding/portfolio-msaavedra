import { Pencil, Plus } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { formatCount } from '@/shared/i18n/plural';
import type { AdminSkill, AdminSkillCategory } from '../shared/admin-types';
import { filterSkillCategories } from '../curated-profiles/selection-overrides';
import { ListToolbar } from '../shared/ListToolbar';
import { MoveHandle, MoveStatus } from '../shared/MoveHandle';
import { NoResults } from '../shared/NoResults';
import { CategoryDialog, SkillDialog } from './SkillDialogs';
import {
  toCategoryBody,
  toSkillCreate,
  toSkillPatch,
  type CategoryDraft,
  type SkillDraft,
} from './skills-form';
import { PageHeader } from '../shared/PageHeader';
import { RowDelete } from '../shared/RowDelete';
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { useClearParams } from '../shared/use-clear-params';
import { useEditParam } from '../shared/use-edit-param';
import { useMoveMode, type MoveMode } from '../shared/use-move-mode';
import { useReorderPending } from '../shared/use-reorder-mutation';
import { useRowFocusAfterRemoval, type RowFocus } from '../shared/use-row-focus-after-removal';
import { useSearchParamText } from '../shared/use-search-param-text';
import {
  notifyError,
  notifySuccess,
  useDeleteSkill,
  useDeleteSkillCategory,
  useReorderSkillCategories,
  useReorderSkills,
  useSaveSkill,
  useSaveSkillCategory,
  useSkillCategories,
} from '../shared/use-admin-api';
import { IconButton } from '../shared/IconButton';

const CATEGORIES_SCOPE = 'categories';
const SKILLS_SCOPE_PREFIX = 'category:';

/** Gestión de categorías y skills (spec `admin-content-management`). */
export function SkillsPage() {
  const categories = useSkillCategories();
  const saveCategory = useSaveSkillCategory();
  const deleteCategory = useDeleteSkillCategory();
  const saveSkill = useSaveSkill();
  const deleteSkill = useDeleteSkill();
  // Orden desde la fila (add-inline-visibility-and-reorder): una sola fila en modo mover a la vez.
  const reorderCategories = useReorderSkillCategories();
  const reorderSkills = useReorderSkills();
  const reorderPending = useReorderPending();
  const move = useMoveMode({
    onCommit: (scope, ids) => {
      if (scope === CATEGORIES_SCOPE) reorderCategories.mutate({ ids });
      else reorderSkills.mutate({ categoryId: scope.slice(SKILLS_SCOPE_PREFIX.length), ids });
    },
  });

  // Búsqueda en la URL (`?q=`): por nombre de skill, el mismo criterio que la pestaña Selección (D5).
  const [query, setQuery] = useSearchParamText('q');
  const clearFilters = useClearParams(['q']);
  const deferredQuery = useDeferredValue(query);
  const all = categories.data;
  const filtered = useMemo(
    () => (all ? filterSkillCategories(all, deferredQuery) : []),
    [all, deferredQuery],
  );
  // Con una búsqueda la lista es un subconjunto: no se reordena (D8).
  const filtering = query.trim() !== '';
  const { cancel: cancelMove, session: moveSession } = move;
  useEffect(() => {
    if (filtering && moveSession) cancelMove();
  }, [filtering, moveSession, cancelMove]);
  const categoryIds = useMemo(() => (all ?? []).map((category) => category.id), [all]);
  // Foco después de borrar una categoría (D9 de `add-safe-delete-with-impact`).
  const emptyAction = useRef<HTMLButtonElement>(null);
  const shownIds = useMemo(() => filtered.map((category) => category.id), [filtered]);
  const rowFocus = useRowFocusAfterRemoval(shownIds, () => emptyAction.current);
  const totalSkills = all?.reduce((sum, category) => sum + category.skills.length, 0) ?? 0;
  const shownSkills = filtered.reduce((sum, category) => sum + category.skills.length, 0);

  // Valores con los que se abrió cada diálogo (el formulario vive dentro del diálogo, D5).
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft | null>(null);
  const [skillDraft, setSkillDraft] = useState<SkillDraft | null>(null);
  const openCategory = (draft: CategoryDraft) => setCategoryDraft(draft);
  const openSkill = (draft: SkillDraft) => setSkillDraft(draft);
  const newCategory = () => openCategory({ name: { es: '', en: '' }, order: 0 });
  const editCategory = (category: AdminSkillCategory) =>
    openCategory({
      id: category.id,
      name: { es: category.name.es, en: category.name.en ?? '' },
      order: category.order,
    });
  const editSkill = (category: AdminSkillCategory, skill: AdminSkill) =>
    openSkill({
      id: skill.id,
      categoryId: category.id,
      originalCategoryId: category.id,
      name: skill.name,
      tags: [...skill.tags],
      order: skill.order,
    });
  // `?editar=<id>` (enlace «Abrir» de la pantalla Revisión): el id puede ser de una categoría o de una skill.
  useEditParam({
    ready: categories.isSuccess,
    find: (id) => {
      for (const category of categories.data ?? []) {
        if (category.id === id) return { category };
        const skill = category.skills.find((candidate) => candidate.id === id);
        if (skill) return { category, skill };
      }
      return undefined;
    },
    onFound: ({ category, skill }) => (skill ? editSkill(category, skill) : editCategory(category)),
  });
  const submitCategory = (draft: CategoryDraft) => {
    saveCategory.mutate(
      { id: draft.id, body: toCategoryBody(draft) },
      {
        onSuccess: () => {
          notifySuccess(draft.id ? 'Categoría actualizada' : 'Categoría creada');
          setCategoryDraft(null);
        },
        onError: (error) => notifyError(error),
      },
    );
  };

  const submitSkill = (draft: SkillDraft) => {
    const options = {
      onSuccess: () => {
        notifySuccess(draft.id ? 'Skill actualizada' : 'Skill creada');
        setSkillDraft(null);
      },
      // Un 404 (la categoría se borró en otra pestaña) deja el diálogo abierto con lo escrito.
      onError: (error: Error) => notifyError(error),
    };
    if (draft.id !== undefined) {
      saveSkill.mutate({ id: draft.id, patch: toSkillPatch(draft) }, options);
    } else {
      saveSkill.mutate({ categoryId: draft.categoryId, create: toSkillCreate(draft) }, options);
    }
  };

  return (
    <>
      <PageHeader
        title="Skills"
        description="Categorías y habilidades técnicas; sus tags deciden qué aparece en cada perfil curado."
        actions={
          <Button onClick={newCategory}>
            <Plus aria-hidden />
            Nueva categoría
          </Button>
        }
      />

      {categories.isPending && <LoadingRows />}
      {categories.isError && (
        <ErrorPanel message={categories.error.message} onRetry={() => void categories.refetch()} />
      )}
      {categories.data?.length === 0 && (
        <EmptyState
          title="Todavía no hay categorías"
          description="Creá la primera para empezar."
          action={
            <Button ref={emptyAction} onClick={newCategory}>
              <Plus aria-hidden />
              Nueva categoría
            </Button>
          }
        />
      )}

      {all && all.length > 0 && (
        <div className="flex flex-col gap-4">
          <ListToolbar
            searchLabel="Buscar skills"
            placeholder="Nombre de la skill…"
            query={query}
            onQueryChange={setQuery}
            count={{
              shown: shownSkills,
              total: totalSkills,
              noun: { one: 'skill', other: 'skills' },
            }}
          />
          <MoveStatus message={move.announcement} />
          {filtering && (
            <p className="text-sm text-text-dim">Limpiá la búsqueda y los filtros para reordenar</p>
          )}
          {filtered.length === 0 ? (
            <NoResults query={query} onClear={clearFilters} />
          ) : (
            (filtering ? filtered : move.orderFor(CATEGORIES_SCOPE, filtered)).map(
              (shownCategory) => {
                // La categoría completa manda en el conteo, el orden de alta y el borrado.
                const category = all.find((candidate) => candidate.id === shownCategory.id);
                if (!category) return null;
                return (
                  <CategoryCard
                    key={category.id}
                    category={category}
                    skills={shownCategory.skills}
                    move={move}
                    reorderPending={reorderPending}
                    canMove={!filtering}
                    canMoveCategory={!filtering && categoryIds.length >= 2}
                    categoryIds={categoryIds}
                    onEdit={() => editCategory(category)}
                    focus={rowFocus}
                    deletingCategory={
                      deleteCategory.isPending && deleteCategory.variables === category.id
                    }
                    deletingSkillId={deleteSkill.isPending ? deleteSkill.variables : undefined}
                    onDelete={() =>
                      deleteCategory.mutate(category.id, {
                        onSuccess: () => {
                          notifySuccess('Categoría borrada');
                          move.announce(`${category.name.es} se borró.`);
                        },
                        onError: (error) => {
                          rowFocus.cancelRemoval(category.id);
                          notifyError(error, 'No se pudo borrar');
                        },
                      })
                    }
                    onAddSkill={() =>
                      openSkill({
                        categoryId: category.id,
                        originalCategoryId: category.id,
                        name: '',
                        tags: [],
                        order: category.skills.length,
                      })
                    }
                    onEditSkill={(skill) => editSkill(category, skill)}
                    onDeleteSkill={(skill, skillFocus) =>
                      deleteSkill.mutate(skill.id, {
                        onSuccess: () => {
                          notifySuccess('Skill borrada');
                          move.announce(`${skill.name} se borró.`);
                        },
                        onError: (error) => {
                          skillFocus.cancelRemoval(skill.id);
                          notifyError(error, 'No se pudo borrar');
                        },
                      })
                    }
                  />
                );
              },
            )
          )}
        </div>
      )}

      {categoryDraft && (
        <CategoryDialog
          key={categoryDraft.id ?? 'nueva'}
          initial={categoryDraft}
          saving={saveCategory.isPending}
          onSubmit={submitCategory}
          onClose={() => setCategoryDraft(null)}
        />
      )}
      {skillDraft && (
        <SkillDialog
          key={skillDraft.id ?? `nueva-${skillDraft.categoryId}`}
          initial={skillDraft}
          categories={categories.data ?? []}
          saving={saveSkill.isPending}
          onSubmit={submitSkill}
          onClose={() => setSkillDraft(null)}
        />
      )}
    </>
  );
}

interface CategoryCardProps {
  category: AdminSkillCategory;
  /** Las skills a pintar: todas, o las que coinciden con la búsqueda. */
  skills: readonly AdminSkill[];
  move: MoveMode;
  reorderPending: boolean;
  /** Sin búsqueda activa: las skills de la categoría se pueden mover. */
  canMove: boolean;
  canMoveCategory: boolean;
  categoryIds: readonly string[];
  onEdit: () => void;
  /** Foco entre categorías después de borrar una. */
  focus: RowFocus;
  deletingCategory: boolean;
  deletingSkillId: string | undefined;
  onDelete: () => void;
  onAddSkill: () => void;
  onEditSkill: (skill: AdminSkill) => void;
  onDeleteSkill: (skill: AdminSkill, focus: RowFocus) => void;
}

function CategoryCard({
  category,
  skills,
  move,
  reorderPending,
  canMove,
  canMoveCategory,
  categoryIds,
  focus,
  deletingCategory,
  deletingSkillId,
  onEdit,
  onDelete,
  onAddSkill,
  onEditSkill,
  onDeleteSkill,
}: CategoryCardProps) {
  // Foco entre las skills de la categoría; si queda vacía, vuelve a «Skill» (alta).
  const addSkill = useRef<HTMLButtonElement>(null);
  const skillIds = useMemo(() => skills.map((skill) => skill.id), [skills]);
  const skillFocus = useRowFocusAfterRemoval(skillIds, () => addSkill.current);
  const skillCount = category.skills.length;
  return (
    <section aria-label={category.name.es} className="surface p-card">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="flex-1 font-semibold text-brand-2-ink">{category.name.es}</h2>
        <span className="text-xs text-text-dim">
          {formatCount(category.skills.length, { one: 'skill', other: 'skills' })}
        </span>
        {canMoveCategory && (
          <MoveHandle
            move={move}
            scope={CATEGORIES_SCOPE}
            id={category.id}
            name={category.name.es}
            ids={categoryIds}
            disabled={reorderPending}
          />
        )}
        <IconButton
          variant="outline"
          size="icon-sm"
          label={`Editar categoría ${category.name.es}`}
          onClick={onEdit}
        >
          <Pencil aria-hidden />
        </IconButton>
        <RowDelete
          rowId={category.id}
          name={category.name.es}
          focus={focus}
          title="Borrar categoría"
          description={`Se borrará "${category.name.es}" y también ${skillCount === 1 ? 'su' : 'sus'} ${formatCount(skillCount, { one: 'skill', other: 'skills' })}. Esta acción no se puede deshacer.`}
          impact={{ kind: 'skill-category', ids: category.skills.map((skill) => skill.id) }}
          confirmLabel={
            skillCount === 0
              ? 'Borrar categoría'
              : `Borrar categoría y ${skillCount === 1 ? 'su skill' : `sus ${skillCount} skills`}`
          }
          deleting={deletingCategory}
          onConfirm={onDelete}
        />
        <Button ref={addSkill} variant="outline" size="sm" onClick={onAddSkill}>
          <Plus aria-hidden />
          Skill
        </Button>
      </header>

      {skills.length === 0 ? (
        <p className="text-sm text-text-dim">Sin skills todavía.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {move.orderFor(`${SKILLS_SCOPE_PREFIX}${category.id}`, skills).map((skill) => (
            <li
              key={skill.id}
              className="flex items-center gap-1 rounded-theme-sm border border-border bg-bg-soft py-1 pr-1 pl-3"
            >
              <span className="text-sm">{skill.name}</span>
              {skill.tags.length > 0 && (
                <span className="text-[10px] text-text-dim">{skill.tags.join(',')}</span>
              )}
              {canMove && category.skills.length >= 2 && (
                <MoveHandle
                  move={move}
                  scope={`${SKILLS_SCOPE_PREFIX}${category.id}`}
                  id={skill.id}
                  name={skill.name}
                  ids={category.skills.map((entry) => entry.id)}
                  orientation="horizontal"
                  disabled={reorderPending}
                />
              )}
              <IconButton
                variant="ghost"
                size="icon-xs"
                label={`Editar ${skill.name}`}
                onClick={() => onEditSkill(skill)}
              >
                <Pencil aria-hidden />
              </IconButton>
              <RowDelete
                compact
                rowId={skill.id}
                name={skill.name}
                focus={skillFocus}
                title="Borrar skill"
                description={`Se borrará "${skill.name}" de ${category.name.es}.`}
                impact={{ kind: 'skill', ids: [skill.id] }}
                deleting={deletingSkillId === skill.id}
                onConfirm={() => onDeleteSkill(skill, skillFocus)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
