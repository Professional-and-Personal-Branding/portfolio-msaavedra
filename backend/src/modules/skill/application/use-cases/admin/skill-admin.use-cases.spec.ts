import { ReorderMismatchError } from '../../../../../shared/domain/errors';
import {
  NewSkillCategoryProps,
  SkillCategory,
} from '../../../domain/entities/skill-category.entity';
import { NewSkillProps, Skill } from '../../../domain/entities/skill.entity';
import {
  SkillCategoryNotFoundError,
  SkillNotFoundError,
} from '../../../domain/errors/skill.errors';
import { SkillCategoryRepository } from '../../../domain/repositories/skill-category.repository';
import {
  CreateSkillCategoryUseCase,
  CreateSkillUseCase,
  DeleteSkillCategoryUseCase,
  DeleteSkillUseCase,
  ListSkillCategoriesAdminUseCase,
  ReorderSkillCategoriesUseCase,
  ReorderSkillsUseCase,
  UpdateSkillCategoryUseCase,
  UpdateSkillUseCase,
} from './skill-admin.use-cases';

function buildRepo() {
  const categories: SkillCategory[] = [
    SkillCategory.create({
      id: 'c1',
      name: { es: 'Lenguajes', en: 'Languages' },
      order: 0,
      skills: [
        Skill.create({ id: 's1', name: 'Java', tags: ['java'], order: 0, categoryId: 'c1' }),
      ],
    }),
    SkillCategory.create({ id: 'c2', name: { es: 'Otra' }, order: 1, skills: [] }),
  ];
  const repo: SkillCategoryRepository = {
    findAll: jest.fn().mockImplementation(() => Promise.resolve([...categories])),
    findById: jest
      .fn()
      .mockImplementation((id: string) =>
        Promise.resolve(categories.find((c) => c.id === id) ?? null),
      ),
    create: jest.fn().mockImplementation((props: NewSkillCategoryProps) => {
      const c = SkillCategory.create({ id: 'c-new', skills: [], ...props });
      categories.push(c);
      return Promise.resolve(c);
    }),
    update: jest.fn().mockImplementation((c: SkillCategory) => Promise.resolve(c)),
    delete: jest.fn().mockImplementation((id: string) => {
      const i = categories.findIndex((c) => c.id === id);
      if (i < 0) return Promise.resolve(false);
      categories.splice(i, 1);
      return Promise.resolve(true);
    }),
    findSkillById: jest
      .fn()
      .mockImplementation((id: string) =>
        Promise.resolve(categories.flatMap((c) => [...c.skills]).find((s) => s.id === id) ?? null),
      ),
    createSkill: jest
      .fn()
      .mockImplementation((categoryId: string, props: NewSkillProps) =>
        Promise.resolve(Skill.create({ id: 's-new', categoryId, ...props })),
      ),
    updateSkill: jest.fn().mockImplementation((s: Skill) => Promise.resolve(s)),
    deleteSkill: jest.fn().mockImplementation((id: string) => Promise.resolve(id === 's1')),
    applyCategoryOrder: jest.fn().mockResolvedValue(true),
    applySkillOrder: jest.fn().mockResolvedValue(true),
  };
  return repo;
}

describe('Skill admin use cases (spec admin-skill-crud)', () => {
  it('lista categorías con nombre crudo y skills con categoryId', async () => {
    const r = await new ListSkillCategoriesAdminUseCase(buildRepo()).execute();
    expect(r.value[0].name).toEqual({ es: 'Lenguajes', en: 'Languages' });
    expect(r.value[0].skills[0]).toEqual({
      id: 's1',
      name: 'Java',
      tags: ['java'],
      order: 0,
      categoryId: 'c1',
    });
  });

  it('crea, edita y borra categorías; 404 en inexistentes', async () => {
    const repo = buildRepo();
    const created = await new CreateSkillCategoryUseCase(repo).execute({
      name: { es: 'Datos', en: 'Data' },
      order: 20,
    });
    expect(created.value.skills).toEqual([]);

    const updated = await new UpdateSkillCategoryUseCase(repo).execute({
      id: 'c1',
      changes: { order: 5 },
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.value.order).toBe(5);
      expect(updated.value.name).toEqual({ es: 'Lenguajes', en: 'Languages' });
    }

    const missing = await new UpdateSkillCategoryUseCase(repo).execute({ id: 'zz', changes: {} });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error).toBeInstanceOf(SkillCategoryNotFoundError);

    expect((await new DeleteSkillCategoryUseCase(repo).execute({ id: 'c2' })).ok).toBe(true);
    expect((await new DeleteSkillCategoryUseCase(repo).execute({ id: 'c2' })).ok).toBe(false);
  });

  it('crea skill en categoría existente; 404 si la categoría no existe', async () => {
    const repo = buildRepo();
    const ok = await new CreateSkillUseCase(repo).execute({
      categoryId: 'c1',
      props: { name: 'Kafka', tags: ['java', 'messaging'], order: 3 },
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.value).toMatchObject({ name: 'Kafka', categoryId: 'c1' });

    const bad = await new CreateSkillUseCase(repo).execute({
      categoryId: 'nope',
      props: { name: 'X', tags: [], order: 0 },
    });
    expect(bad.ok).toBe(false);
  });

  it('edita skill (tags, mover de categoría); 404 skill y 404 categoría destino', async () => {
    const repo = buildRepo();
    const useCase = new UpdateSkillUseCase(repo);

    const tags = await useCase.execute({ id: 's1', changes: { tags: ['ruby'] } });
    expect(tags.ok).toBe(true);
    if (tags.ok) expect(tags.value.tags).toEqual(['ruby']);

    const moved = await useCase.execute({ id: 's1', changes: { categoryId: 'c2' } });
    expect(moved.ok).toBe(true);
    if (moved.ok) expect(moved.value.categoryId).toBe('c2');

    const noSkill = await useCase.execute({ id: 'zz', changes: {} });
    expect(noSkill.ok).toBe(false);
    if (!noSkill.ok) expect(noSkill.error).toBeInstanceOf(SkillNotFoundError);

    const noCat = await useCase.execute({ id: 's1', changes: { categoryId: 'nope' } });
    expect(noCat.ok).toBe(false);
    if (!noCat.ok) expect(noCat.error).toBeInstanceOf(SkillCategoryNotFoundError);
  });

  it('borra skill; 404 si no existe', async () => {
    const repo = buildRepo();
    expect((await new DeleteSkillUseCase(repo).execute({ id: 's1' })).ok).toBe(true);
    expect((await new DeleteSkillUseCase(repo).execute({ id: 'zz' })).ok).toBe(false);
  });
});

/** Repositorio mínimo para los reordenamientos: dos categorías con dos y una skill. */
function reorderRepo(): {
  repo: SkillCategoryRepository;
  applyCategoryOrder: jest.Mock;
  applySkillOrder: jest.Mock;
} {
  const categories = [
    SkillCategory.create({
      id: 'c1',
      name: { es: 'Lenguajes' },
      order: 0,
      skills: [
        Skill.create({ id: 's1', name: 'Java', tags: [], order: 0, categoryId: 'c1' }),
        Skill.create({ id: 's2', name: 'Kotlin', tags: [], order: 1, categoryId: 'c1' }),
      ],
    }),
    SkillCategory.create({
      id: 'c2',
      name: { es: 'Cloud' },
      order: 1,
      skills: [Skill.create({ id: 's3', name: 'AWS', tags: [], order: 0, categoryId: 'c2' })],
    }),
  ];
  const applyCategoryOrder = jest.fn().mockResolvedValue(true);
  const applySkillOrder = jest.fn().mockResolvedValue(true);
  const repo: SkillCategoryRepository = {
    findAll: jest.fn().mockResolvedValue(categories),
    findById: jest
      .fn()
      .mockImplementation((id: string) =>
        Promise.resolve(categories.find((c) => c.id === id) ?? null),
      ),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    findSkillById: jest.fn(),
    createSkill: jest.fn(),
    updateSkill: jest.fn(),
    deleteSkill: jest.fn(),
    applyCategoryOrder,
    applySkillOrder,
  };
  return { repo, applyCategoryOrder, applySkillOrder };
}

describe('ReorderSkillCategoriesUseCase (spec admin-skill-crud)', () => {
  it('permutación válida: llama a applyCategoryOrder con los ids en orden', async () => {
    const { repo, applyCategoryOrder } = reorderRepo();
    const result = await new ReorderSkillCategoriesUseCase(repo).execute({ ids: ['c2', 'c1'] });
    expect(result.ok).toBe(true);
    expect(applyCategoryOrder).toHaveBeenCalledWith(['c2', 'c1']);
  });

  it.each([
    ['falta una', ['c1']],
    ['sobra una', ['c1', 'c2', 'x']],
    ['repetida', ['c1', 'c1']],
  ])('%s: ReorderMismatchError sin llamar a applyCategoryOrder', async (_caso, ids) => {
    const { repo, applyCategoryOrder } = reorderRepo();
    const result = await new ReorderSkillCategoriesUseCase(repo).execute({ ids });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBeInstanceOf(ReorderMismatchError);
    expect(applyCategoryOrder).not.toHaveBeenCalled();
  });

  it('applyCategoryOrder en false: ReorderMismatchError', async () => {
    const { repo, applyCategoryOrder } = reorderRepo();
    applyCategoryOrder.mockResolvedValueOnce(false);
    const result = await new ReorderSkillCategoriesUseCase(repo).execute({ ids: ['c1', 'c2'] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBeInstanceOf(ReorderMismatchError);
  });
});

describe('ReorderSkillsUseCase (spec admin-skill-crud)', () => {
  it('permutación válida de una categoría: llama a applySkillOrder con su id', async () => {
    const { repo, applySkillOrder } = reorderRepo();
    const result = await new ReorderSkillsUseCase(repo).execute({
      categoryId: 'c1',
      ids: ['s2', 's1'],
    });
    expect(result.ok).toBe(true);
    expect(applySkillOrder).toHaveBeenCalledWith('c1', ['s2', 's1']);
  });

  it('categoría inexistente: SkillCategoryNotFoundError sin llamar a applySkillOrder', async () => {
    const { repo, applySkillOrder } = reorderRepo();
    const result = await new ReorderSkillsUseCase(repo).execute({
      categoryId: 'no-existe',
      ids: ['s1'],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBeInstanceOf(SkillCategoryNotFoundError);
    expect(applySkillOrder).not.toHaveBeenCalled();
  });

  it.each([
    ['falta una', ['s1']],
    ['sobra una', ['s1', 's2', 'x']],
    ['repetida', ['s1', 's1']],
    ['de otra categoría', ['s1', 's3']],
  ])('%s: ReorderMismatchError sin llamar a applySkillOrder', async (_caso, ids) => {
    const { repo, applySkillOrder } = reorderRepo();
    const result = await new ReorderSkillsUseCase(repo).execute({ categoryId: 'c1', ids });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBeInstanceOf(ReorderMismatchError);
    expect(applySkillOrder).not.toHaveBeenCalled();
  });

  it('applySkillOrder en false: ReorderMismatchError', async () => {
    const { repo, applySkillOrder } = reorderRepo();
    applySkillOrder.mockResolvedValueOnce(false);
    const result = await new ReorderSkillsUseCase(repo).execute({
      categoryId: 'c1',
      ids: ['s1', 's2'],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBeInstanceOf(ReorderMismatchError);
  });
});
