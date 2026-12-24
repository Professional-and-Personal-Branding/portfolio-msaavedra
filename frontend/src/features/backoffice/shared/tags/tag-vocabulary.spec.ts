import { describe, expect, it } from 'vitest';
import {
  makeAdminCuratedProfile,
  makeAdminExperience,
  makeAdminProject,
  makeAdminRepository,
} from '@/test/fixtures/admin';
import type { AdminSkillCategory } from '../admin-types';
import {
  buildTagVocabulary,
  describeTagEvidence,
  findExistingTag,
  NEW_TAG_MARK,
  suggestTags,
  type BuildTagVocabularyInput,
} from './tag-vocabulary';

const category = (tags: string[][]): AdminSkillCategory => ({
  id: 'cat-1',
  name: { es: 'Cat', en: 'Cat' },
  order: 0,
  skills: tags.map((skillTags, index) => ({
    id: `sk-${index}`,
    categoryId: 'cat-1',
    name: `Skill ${index}`,
    tags: skillTags,
    order: index,
  })),
});

const input = (overrides: Partial<BuildTagVocabularyInput> = {}): BuildTagVocabularyInput => ({
  experiences: [],
  categories: [],
  projects: [],
  repositories: [],
  profiles: [],
  ...overrides,
});

describe('buildTagVocabulary', () => {
  it('une los tags de las cuatro listas y de los filterTags de perfiles no archivados', () => {
    const vocabulary = buildTagVocabulary(
      input({
        experiences: [makeAdminExperience({ tags: ['java'] })],
        categories: [category([['spring-boot']])],
        projects: [makeAdminProject({ tags: ['react'] })],
        repositories: [makeAdminRepository({ tags: ['go'] })],
        profiles: [
          makeAdminCuratedProfile({ filterTags: ['devops'] }),
          makeAdminCuratedProfile({ id: 'cp-2', filterTags: ['python'], archivedAt: '2026-01-01' }),
        ],
      }),
    );
    expect(vocabulary.tags).toEqual(['devops', 'go', 'java', 'react', 'spring-boot']);
  });

  it('un perfil archivado no cuenta en profiles; uno no listado ni público sí', () => {
    const vocabulary = buildTagVocabulary(
      input({
        experiences: [makeAdminExperience({ tags: ['java'] })],
        profiles: [
          makeAdminCuratedProfile({ filterTags: ['java'], visibility: 'PRIVATE' }),
          makeAdminCuratedProfile({ id: 'cp-2', filterTags: ['java'], archivedAt: '2026-01-01' }),
        ],
      }),
    );
    expect(vocabulary.evidence.get('java')?.profiles).toBe(1);
  });

  it('un ítem con un tag repetido cuenta una vez', () => {
    const vocabulary = buildTagVocabulary(
      input({ experiences: [makeAdminExperience({ tags: ['java', 'java'] })] }),
    );
    expect(vocabulary.evidence.get('java')).toEqual({ items: 1, visibleItems: 1, profiles: 0 });
  });

  it('una experiencia oculta cuenta en items pero no en visibleItems; la skill siempre es visible', () => {
    const vocabulary = buildTagVocabulary(
      input({
        experiences: [
          makeAdminExperience({ id: 'e1', tags: ['fullstack'], visible: false }),
          makeAdminExperience({ id: 'e2', tags: ['solo-oculto'], visible: false }),
        ],
        categories: [category([['fullstack']])],
      }),
    );
    expect(vocabulary.evidence.get('fullstack')).toEqual({
      items: 2,
      visibleItems: 1,
      profiles: 0,
    });
    expect(vocabulary.evidence.get('solo-oculto')).toEqual({
      items: 1,
      visibleItems: 0,
      profiles: 0,
    });
  });

  it('extraFilterTags suma tags sin ítems ni perfiles; el borrador no cuenta como perfil guardado', () => {
    const vocabulary = buildTagVocabulary(input({ extraFilterTags: ['kafka'] }));
    expect(vocabulary.tags).toEqual(['kafka']);
    expect(vocabulary.evidence.get('kafka')).toEqual({ items: 0, visibleItems: 0, profiles: 0 });
  });
});

describe('suggestTags', () => {
  const vocabulary = buildTagVocabulary(
    input({
      experiences: [
        makeAdminExperience({ id: 'e1', tags: ['java', 'javascript', 'spring-boot', 'ñandú'] }),
        makeAdminExperience({ id: 'e2', tags: ['javascript', 'nodejs'] }),
        makeAdminExperience({ id: 'e3', tags: ['javascript', 'Café'] }),
      ],
    }),
  );

  it('prefijo antes que contenido; en cada grupo, más ítems y luego alfabético', () => {
    expect(suggestTags(vocabulary, 'jav', [])).toEqual(['javascript', 'java']);
    expect(suggestTags(vocabulary, 'a', [])).toEqual(['javascript', 'Café', 'java', 'ñandú']);
  });

  it('no distingue mayúsculas ni acentos', () => {
    expect(suggestTags(vocabulary, 'NAND', [])).toEqual(['ñandú']);
    expect(suggestTags(vocabulary, 'cafe', [])).toEqual(['Café']);
    expect(suggestTags(vocabulary, 'CAFÉ', [])).toEqual(['Café']);
  });

  it('deja afuera los ya elegidos', () => {
    expect(suggestTags(vocabulary, 'jav', ['javascript'])).toEqual(['java']);
  });

  it('con el campo vacío ofrece los más usados, hasta el tope', () => {
    const many = buildTagVocabulary(
      input({
        experiences: [
          makeAdminExperience({
            tags: Array.from({ length: 12 }, (_, i) => `t${String(i).padStart(2, '0')}`),
          }),
        ],
      }),
    );
    expect(suggestTags(many, '', [])).toHaveLength(8);
    expect(suggestTags(vocabulary, '', [])[0]).toBe('javascript');
    expect(suggestTags(many, '', [], 3)).toHaveLength(3);
  });
});

describe('findExistingTag', () => {
  it('encuentra el tag salvo mayúsculas y devuelve su forma', () => {
    const vocabulary = buildTagVocabulary(
      input({ experiences: [makeAdminExperience({ tags: ['java'] })] }),
    );
    expect(findExistingTag(vocabulary, ' JAVA ')).toBe('java');
    expect(findExistingTag(vocabulary, 'kotlin')).toBeNull();
    expect(findExistingTag(vocabulary, '  ')).toBeNull();
  });

  it('con dos variantes gana la de más ítems', () => {
    const vocabulary = buildTagVocabulary(
      input({
        experiences: [
          makeAdminExperience({ id: 'e1', tags: ['AWS'] }),
          makeAdminExperience({ id: 'e2', tags: ['aws'] }),
          makeAdminExperience({ id: 'e3', tags: ['aws'] }),
        ],
      }),
    );
    expect(findExistingTag(vocabulary, 'Aws')).toBe('aws');
  });
});

describe('describeTagEvidence', () => {
  const vocabulary = buildTagVocabulary(
    input({
      experiences: [
        makeAdminExperience({ id: 'e1', tags: ['java', 'oculto'], visible: false }),
        makeAdminExperience({ id: 'e2', tags: ['java'] }),
      ],
      profiles: [makeAdminCuratedProfile({ filterTags: ['java', 'huerfano'] })],
    }),
  );

  it('item: «ningún perfil lo filtra» solo sin perfiles', () => {
    expect(describeTagEvidence(vocabulary, 'oculto', 'item')).toBe('ningún perfil lo filtra');
    expect(describeTagEvidence(vocabulary, 'java', 'item')).toBeNull();
    expect(describeTagEvidence(vocabulary, 'nuevo', 'item')).toBeNull();
  });

  it('filter: sin ítems, solo ocultos o sin marca', () => {
    expect(describeTagEvidence(vocabulary, 'huerfano', 'filter')).toBe('ningún ítem lo usa');
    expect(describeTagEvidence(vocabulary, 'nuevo', 'filter')).toBe('ningún ítem lo usa');
    expect(describeTagEvidence(vocabulary, 'oculto', 'filter')).toBe('solo en ítems ocultos');
    expect(describeTagEvidence(vocabulary, 'java', 'filter')).toBeNull();
  });

  it('los textos de la opción de crear son los de la spec', () => {
    expect(NEW_TAG_MARK.item).toBe('tag nuevo: no lo usa ningún perfil');
    expect(NEW_TAG_MARK.filter).toBe('tag nuevo: ningún ítem lo usa');
  });
});
