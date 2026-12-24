import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { formatCount } from '@/shared/i18n/plural';
import type { AdminSkill, AdminSkillCategory } from '../shared/admin-types';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { filterSkillCategories } from '../curated-profiles/selection-overrides';
import { ListToolbar } from '../shared/ListToolbar';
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
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { useClearParams } from '../shared/use-clear-params';
import { useEditParam } from '../shared/use-edit-param';
import { useSearchParamText } from '../shared/use-search-param-text';
import {
  notifyError,
  notifySuccess,
  useDeleteSkill,
  useDeleteSkillCategory,
  useSaveSkill,
  useSaveSkillCategory,
  useSkillCategories,
} from '../shared/use-admin-api';
import { IconButton } from '../shared/IconButton';

/** Gestión de categorías y skills (spec `admin-content-management`). */
export function SkillsPage() {
  const categories = useSkillCategories();
  const saveCategory = useSaveSkillCategory();
  const deleteCategory = useDeleteSkillCategory();
  const saveSkill = useSaveSkill();
  const deleteSkill = useDeleteSkill();

  // Búsqueda en la URL (`?q=`): por nombre de skill, el mismo criterio que la pestaña Selección (D5).
  const [query, setQuery] = useSearchParamText('q');
  const clearFilters = useClearParams(['q']);
  const deferredQuery = useDeferredValue(query);
  const all = categories.data;
  const filtered = useMemo(
    () => (all ? filterSkillCategories(all, deferredQuery) : []),
    [all, deferredQuery],
  );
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
            <Button onClick={newCategory}>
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
          {filtered.length === 0 ? (
            <NoResults query={query} onClear={clearFilters} />
          ) : (
            filtered.map((shownCategory) => {
              // La categoría completa manda en el conteo, el orden de alta y el borrado.
              const category = all.find((candidate) => candidate.id === shownCategory.id);
              if (!category) return null;
              return (
                <CategoryCard
                  key={category.id}
                  category={category}
                  skills={shownCategory.skills}
                  onEdit={() => editCategory(category)}
                  onDelete={() =>
                    deleteCategory.mutate(category.id, {
                      onSuccess: () => notifySuccess('Categoría borrada'),
                      onError: (error) => notifyError(error, 'No se pudo borrar'),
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
                  onDeleteSkill={(skill) =>
                    deleteSkill.mutate(skill.id, {
                      onSuccess: () => notifySuccess('Skill borrada'),
                      onError: (error) => notifyError(error, 'No se pudo borrar'),
                    })
                  }
                />
              );
            })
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
  onEdit: () => void;
  onDelete: () => void;
  onAddSkill: () => void;
  onEditSkill: (skill: AdminSkill) => void;
  onDeleteSkill: (skill: AdminSkill) => void;
}

function CategoryCard({
  category,
  skills,
  onEdit,
  onDelete,
  onAddSkill,
  onEditSkill,
  onDeleteSkill,
}: CategoryCardProps) {
  return (
    <section aria-label={category.name.es} className="surface p-card">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="flex-1 font-semibold text-brand-2-ink">{category.name.es}</h2>
        <span className="text-xs text-text-dim">
          {formatCount(category.skills.length, { one: 'skill', other: 'skills' })}
        </span>
        <IconButton
          variant="outline"
          size="icon-sm"
          label={`Editar categoría ${category.name.es}`}
          onClick={onEdit}
        >
          <Pencil aria-hidden />
        </IconButton>
        <ConfirmDialog
          tone="destructive"
          trigger={
            <IconButton
              variant="outline"
              size="icon-sm"
              label={`Borrar categoría ${category.name.es}`}
            >
              <Trash2 aria-hidden />
            </IconButton>
          }
          title="Borrar categoría"
          description={`Se borrará "${category.name.es}" y también ${category.skills.length === 1 ? 'su' : 'sus'} ${formatCount(category.skills.length, { one: 'skill', other: 'skills' })}. Esta acción no se puede deshacer.`}
          onConfirm={onDelete}
        />
        <Button variant="outline" size="sm" onClick={onAddSkill}>
          <Plus aria-hidden />
          Skill
        </Button>
      </header>

      {skills.length === 0 ? (
        <p className="text-sm text-text-dim">Sin skills todavía.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li
              key={skill.id}
              className="flex items-center gap-1 rounded-theme-sm border border-border bg-bg-soft py-1 pr-1 pl-3"
            >
              <span className="text-sm">{skill.name}</span>
              {skill.tags.length > 0 && (
                <span className="text-[10px] text-text-dim">{skill.tags.join(',')}</span>
              )}
              <IconButton
                variant="ghost"
                size="icon-xs"
                label={`Editar ${skill.name}`}
                onClick={() => onEditSkill(skill)}
              >
                <Pencil aria-hidden />
              </IconButton>
              <ConfirmDialog
                tone="destructive"
                trigger={
                  <IconButton variant="ghost" size="icon-xs" label={`Borrar ${skill.name}`}>
                    <Trash2 aria-hidden />
                  </IconButton>
                }
                title="Borrar skill"
                description={`Se borrará "${skill.name}" de ${category.name.es}.`}
                onConfirm={() => onDeleteSkill(skill)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
