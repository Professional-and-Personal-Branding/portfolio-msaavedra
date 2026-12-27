import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import type { AdminSkillCategory } from '../shared/admin-types';
import { TagComboboxField } from '../shared/fields/TagComboboxField';
import { useTagVocabulary } from '../shared/tags/use-tag-vocabulary';
import { LocalizedField } from '../shared/fields/LocalizedField';
import { UnsavedChangesPrompt } from '../shared/UnsavedChangesPrompt';
import { useDialogDiscardGuard } from '../shared/use-dialog-discard-guard';
import {
  categoryFormSchema,
  skillDirtyKey,
  skillFormSchema,
  toCategoryBody,
  type CategoryDraft,
  type CategoryFormValues,
  type SkillDraft,
  type SkillFormValues,
} from './skills-form';

/** Lleva el foco al primer control inválido una vez que el formulario pintó sus errores. */
function focusFirstInvalid(form: HTMLFormElement | null) {
  setTimeout(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
}

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-danger-ink">
      {message}
    </p>
  );
}

interface CategoryDialogProps {
  /** Valores con los que se abrió: contra ellos se mide si hay cambios (D12). */
  initial: CategoryDraft;
  saving: boolean;
  onSubmit: (draft: CategoryDraft) => void;
  onClose: () => void;
}

/** Alta y edición de una categoría: React Hook Form + Zod, validado al pulsar *Guardar* (D5). */
export function CategoryDialog({ initial, saving, onSubmit, onClose }: CategoryDialogProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: initial.name, order: initial.order },
    shouldFocusError: false,
  });
  const values = useWatch({ control });
  const dirty =
    JSON.stringify(
      toCategoryBody({
        ...initial,
        name: { es: values.name?.es ?? '', en: values.name?.en ?? '' },
        order: values.order ?? 0,
      }),
    ) !== JSON.stringify(toCategoryBody(initial));
  const guard = useDialogDiscardGuard({ dirty, onClose, saving });

  const submit = handleSubmit((parsed) =>
    onSubmit({ ...initial, name: parsed.name, order: parsed.order }),
  );

  return (
    <Dialog open onOpenChange={(open) => !open && guard.requestClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial.id ? 'Editar categoría' : 'Nueva categoría'}</DialogTitle>
          <DialogDescription>
            El nombre se muestra en la grilla de skills de la vista pública.
          </DialogDescription>
        </DialogHeader>
        <form
          ref={(node) => guard.bindForm(node)}
          onSubmit={(event) => {
            const form = event.currentTarget;
            void submit(event).then(() => focusFirstInvalid(form));
          }}
          className="flex flex-col gap-4"
          noValidate
        >
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <LocalizedField
                label="Nombre"
                required
                value={field.value}
                error={errors.name?.es?.message}
                onChange={(name) => field.onChange({ es: name.es, en: name.en ?? '' })}
              />
            )}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="category-order">Orden</Label>
            <Input
              id="category-order"
              type="number"
              min={0}
              aria-invalid={errors.order ? true : undefined}
              aria-describedby={errors.order ? 'category-order-error' : undefined}
              {...register('order', { valueAsNumber: true })}
            />
            <FieldError id="category-order-error" message={errors.order?.message} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={guard.requestClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
        <UnsavedChangesPrompt {...guard.promptProps} />
      </DialogContent>
    </Dialog>
  );
}

interface SkillDialogProps {
  initial: SkillDraft;
  categories: AdminSkillCategory[];
  saving: boolean;
  onSubmit: (draft: SkillDraft) => void;
  onClose: () => void;
}

/** Alta y edición de una skill, con selector de categoría para moverla (D4 y D5). */
export function SkillDialog({ initial, categories, saving, onSubmit, onClose }: SkillDialogProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SkillFormValues>({
    resolver: zodResolver(skillFormSchema),
    defaultValues: {
      name: initial.name,
      tags: initial.tags,
      order: initial.order,
      categoryId: initial.categoryId,
    },
    shouldFocusError: false,
  });
  const values = useWatch({ control });
  const dirty =
    skillDirtyKey({
      ...initial,
      name: values.name ?? initial.name,
      tags: (values.tags ?? initial.tags).filter((tag): tag is string => tag !== undefined),
      order: values.order ?? 0,
      categoryId: values.categoryId ?? initial.categoryId,
    }) !== skillDirtyKey(initial);
  const vocabulary = useTagVocabulary();
  const guard = useDialogDiscardGuard({ dirty, onClose, saving });

  const submit = handleSubmit((parsed) => onSubmit({ ...initial, ...parsed }));
  const ordered = [...categories].sort((a, b) => a.name.es.localeCompare(b.name.es, 'es'));

  return (
    <Dialog open onOpenChange={(open) => !open && guard.requestClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial.id ? 'Editar skill' : 'Nueva skill'}</DialogTitle>
          <DialogDescription>
            La categoría decide en qué tarjeta se muestra; cambiarla mueve la skill.
          </DialogDescription>
        </DialogHeader>
        <form
          ref={(node) => guard.bindForm(node)}
          onSubmit={(event) => {
            const form = event.currentTarget;
            void submit(event).then(() => focusFirstInvalid(form));
          }}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="skill-category">Categoría</Label>
            <Controller
              control={control}
              name="categoryId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="skill-category" aria-label="Categoría">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ordered.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name.es}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="skill-name">
              Nombre<span className="text-brand-ink"> *</span>
            </Label>
            <Input
              id="skill-name"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? 'skill-name-error' : undefined}
              {...register('name')}
            />
            <FieldError id="skill-name-error" message={errors.name?.message} />
          </div>
          <Controller
            control={control}
            name="tags"
            render={({ field }) => (
              <TagComboboxField
                label="Tags"
                context="item"
                vocabulary={vocabulary}
                value={field.value}
                placeholder="java"
                description="Deciden en qué perfiles curados aparece esta skill. Los perfiles sin tags de filtrado muestran todo."
                onChange={field.onChange}
              />
            )}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="skill-order">Orden</Label>
            <Input
              id="skill-order"
              type="number"
              min={0}
              aria-invalid={errors.order ? true : undefined}
              aria-describedby={errors.order ? 'skill-order-error' : undefined}
              {...register('order', { valueAsNumber: true })}
            />
            <FieldError id="skill-order-error" message={errors.order?.message} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={guard.requestClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
        <UnsavedChangesPrompt {...guard.promptProps} />
      </DialogContent>
    </Dialog>
  );
}
