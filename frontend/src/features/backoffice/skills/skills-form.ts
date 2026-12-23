import { z } from 'zod';
import type { CreateSkillBody, LocalizedText, UpdateSkillBody } from '../shared/admin-types';
import { toLocalizedPayload } from '../shared/fields/localized';

/** Mensajes literales: los cita el manual y `manual:check` los busca en este archivo (D5). */
export const SKILL_MESSAGES = {
  categoryName: 'El nombre en español es obligatorio',
  skillName: 'El nombre es obligatorio',
  orderInteger: 'El orden debe ser un entero',
  orderNegative: 'El orden no puede ser negativo',
} as const;

export interface CategoryDraft {
  id?: string;
  name: LocalizedText;
  order: number;
}

export interface SkillDraft {
  id?: string;
  /** Categoría elegida en el selector (al abrir, la de la tarjeta o la actual de la skill). */
  categoryId: string;
  /** Categoría con la que se abrió el diálogo: solo si difiere, el `PATCH` lleva `categoryId`. */
  originalCategoryId: string;
  name: string;
  tags: string[];
  order: number;
}

const orderSchema = z
  .number({ error: SKILL_MESSAGES.orderInteger })
  .int(SKILL_MESSAGES.orderInteger)
  .min(0, SKILL_MESSAGES.orderNegative);

export const categoryFormSchema = z.object({
  name: z.object({
    es: z.string().trim().min(1, SKILL_MESSAGES.categoryName),
    en: z.string(),
  }),
  order: orderSchema,
});

export const skillFormSchema = z.object({
  name: z.string().trim().min(1, SKILL_MESSAGES.skillName),
  tags: z.array(z.string()),
  order: orderSchema,
  categoryId: z.string().min(1),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
export type SkillFormValues = z.infer<typeof skillFormSchema>;

/** Cuerpo que envía *Guardar* una categoría; también define qué cuenta como cambio (D12). */
export function toCategoryBody(draft: CategoryDraft) {
  return { name: toLocalizedPayload(draft.name), order: draft.order };
}

/** Cuerpo del alta de una skill: nunca lleva `categoryId` (la ruta la decide; la API lo rechazaría). */
export function toSkillCreate(draft: SkillDraft): CreateSkillBody {
  return { name: draft.name.trim(), tags: draft.tags, order: draft.order };
}

/** Cuerpo del `PATCH` de una skill: suma `categoryId` solo si el selector la cambió. */
export function toSkillPatch(draft: SkillDraft): UpdateSkillBody {
  const body = toSkillCreate(draft);
  return draft.categoryId === draft.originalCategoryId
    ? body
    : { ...body, categoryId: draft.categoryId };
}

/** Qué cuenta como cambio en el diálogo de skill (D12): el cuerpo más la categoría elegida. */
export function skillDirtyKey(draft: SkillDraft): string {
  return JSON.stringify({ ...toSkillCreate(draft), categoryId: draft.categoryId });
}
