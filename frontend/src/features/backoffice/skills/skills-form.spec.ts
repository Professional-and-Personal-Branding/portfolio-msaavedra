import { describe, expect, it } from 'vitest';
import {
  categoryFormSchema,
  skillDirtyKey,
  SKILL_MESSAGES,
  skillFormSchema,
  toSkillCreate,
  toSkillPatch,
  type SkillDraft,
} from './skills-form';

const draft = (patch: Partial<SkillDraft> = {}): SkillDraft => ({
  id: 'sk-1',
  categoryId: 'cat-1',
  originalCategoryId: 'cat-1',
  name: 'Java',
  tags: ['java'],
  order: 1,
  ...patch,
});

const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((issue) => issue.message) ?? [];

describe('categoryFormSchema', () => {
  it('rechaza el nombre vacío o de solo espacios', () => {
    for (const es of ['', '   ']) {
      const result = categoryFormSchema.safeParse({ name: { es, en: '' }, order: 0 });
      expect(messages(result)).toContain(SKILL_MESSAGES.categoryName);
    }
  });

  it('rechaza el orden negativo y el decimal', () => {
    expect(
      messages(categoryFormSchema.safeParse({ name: { es: 'X', en: '' }, order: -1 })),
    ).toEqual([SKILL_MESSAGES.orderNegative]);
    expect(
      messages(categoryFormSchema.safeParse({ name: { es: 'X', en: '' }, order: 1.5 })),
    ).toEqual([SKILL_MESSAGES.orderInteger]);
  });

  it('un orden vacío (NaN) dice que debe ser entero', () => {
    expect(
      messages(categoryFormSchema.safeParse({ name: { es: 'X', en: '' }, order: Number.NaN })),
    ).toEqual([SKILL_MESSAGES.orderInteger]);
  });
});

describe('skillFormSchema', () => {
  it('rechaza el nombre vacío o de solo espacios', () => {
    for (const name of ['', '  ']) {
      const result = skillFormSchema.safeParse({ name, tags: [], order: 0, categoryId: 'c' });
      expect(messages(result)).toEqual([SKILL_MESSAGES.skillName]);
    }
  });

  it('rechaza el orden negativo y el decimal', () => {
    const base = { name: 'Go', tags: [], categoryId: 'c' };
    expect(messages(skillFormSchema.safeParse({ ...base, order: -1 }))).toEqual([
      SKILL_MESSAGES.orderNegative,
    ]);
    expect(messages(skillFormSchema.safeParse({ ...base, order: 1.5 }))).toEqual([
      SKILL_MESSAGES.orderInteger,
    ]);
  });
});

describe('toSkillPatch / toSkillCreate / skillDirtyKey', () => {
  it('toSkillPatch sin cambio de categoría no lleva categoryId', () => {
    expect(toSkillPatch(draft())).toEqual({ name: 'Java', tags: ['java'], order: 1 });
  });

  it('toSkillPatch con otra categoría lleva categoryId', () => {
    expect(toSkillPatch(draft({ categoryId: 'cat-2' }))).toEqual({
      name: 'Java',
      tags: ['java'],
      order: 1,
      categoryId: 'cat-2',
    });
  });

  it('toSkillCreate nunca lleva categoryId', () => {
    expect(toSkillCreate(draft({ categoryId: 'cat-2' }))).not.toHaveProperty('categoryId');
  });

  it('un espacio al final del nombre no cambia skillDirtyKey; la categoría sí', () => {
    expect(skillDirtyKey(draft({ name: 'Java ' }))).toBe(skillDirtyKey(draft()));
    expect(skillDirtyKey(draft({ categoryId: 'cat-2' }))).not.toBe(skillDirtyKey(draft()));
  });
});
