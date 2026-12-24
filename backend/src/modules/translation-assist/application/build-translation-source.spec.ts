import { TranslatableEntity } from '../domain/translatable-fields';
import { resolveTranslationItems, termCatalog, toTaskSource } from './build-translation-source';
import type { TranslationContent } from './translation-content.loader';

/** Dobles mínimos: la resolución solo lee los campos que usa. */
function stub<T>(fields: Record<string, unknown>): T {
  return fields as unknown as T;
}

const experience = stub<TranslationContent['experiences'][number]>({
  id: 'exp-1',
  company: 'Acme Pagos',
  role: { es: 'Tech Lead', en: 'Tech Lead' },
  summary: { es: 'Lideré el equipo de Acme Pagos con CI/CD desde 2019.', en: '' },
  highlights: { es: ['Migré a Kubernetes', 'Reduje el costo un 30 %'], en: [] },
  technologies: ['Kubernetes', 'Kafka'],
  tags: ['leadership'],
});

const content: TranslationContent = {
  profile: stub({
    id: 'pf-1',
    fullName: 'Alex Rivera',
    headline: { es: 'Ingeniera de software', en: '' },
    summary: { es: 'Resumen', en: 'Summary' },
    availability: {
      modality: { es: 'Remoto', en: '' },
      contractType: null,
      startDate: null,
    },
    languages: [
      stub({
        id: 'lang-1',
        name: 'Inglés',
        nameI18n: { es: 'Inglés', en: '' },
        level: { es: 'Avanzado', en: '' },
        detail: null,
      }),
    ],
  }),
  experiences: [experience],
  skillCategories: [
    stub({ id: 'sk-1', name: { es: 'Lenguajes', en: '' }, skills: [{ name: 'Go' }] }),
  ],
  education: [stub({ id: 'ed-1', institution: 'Universidad Ejemplo', degree: 'Ingeniería' })],
  certifications: [],
  projects: [
    stub({
      id: 'pr-1',
      name: 'Proyecto Sol',
      role: { es: 'Líder', en: '' },
      summary: { es: 'Plataforma con Kafka', en: 'Platform with Kafka' },
      technologies: ['Kafka'],
      tags: [],
    }),
  ],
  repositories: [],
  socialLinks: [],
  curatedProfiles: [
    stub({
      id: 'cp-1',
      title: { es: 'Perfil Backend', en: '' },
      headline: { es: '', en: '' },
      description: null,
      roleType: { es: 'Backend', en: '' },
    }),
  ],
};

const req = (entity: TranslatableEntity, id: string, field: string) => ({ entity, id, field });

describe('resolveTranslationItems (D9)', () => {
  it('arma ref opacos en el orden pedido, con rótulo, nombre y términos protegidos', () => {
    const { items, skipped } = resolveTranslationItems(content, [
      req('project', 'pr-1', 'role'),
      req('experience', 'exp-1', 'summary'),
    ]);
    expect(skipped).toEqual([]);
    expect(items.map((item) => [item.ref, item.entity, item.field])).toEqual([
      ['c1', 'project', 'role'],
      ['c2', 'experience', 'summary'],
    ]);
    const summary = items[1];
    expect(summary.label).toBe('Experiencias · Resumen');
    expect(summary.name).toBe('Acme Pagos — Tech Lead');
    expect(summary.context).toBe('experiencia.resumen');
    expect(summary.source).toBe('Lideré el equipo de Acme Pagos con CI/CD desde 2019.');
    expect(summary.keep).toEqual(['Acme Pagos', 'CI/CD']);
  });

  it('highlights va como lista y conserva los términos del catálogo que aparecen', () => {
    const { items } = resolveTranslationItems(content, [req('experience', 'exp-1', 'highlights')]);
    expect(items[0].kind).toBe('list');
    expect(items[0].source).toEqual(['Migré a Kubernetes', 'Reduje el costo un 30 %']);
    expect(items[0].keep).toEqual(['Kubernetes']);
  });

  it('availability.modality se lee anidado del perfil base', () => {
    const { items } = resolveTranslationItems(content, [
      req('profile', 'pf-1', 'availability.modality'),
    ]);
    expect(items[0].source).toBe('Remoto');
    expect(items[0].label).toBe('Perfil base · Disponibilidad: modalidad');
  });

  it('los idiomas del perfil salen del perfil base', () => {
    const { items } = resolveTranslationItems(content, [req('language', 'lang-1', 'level')]);
    expect(items[0].source).toBe('Avanzado');
    expect(items[0].name).toBe('Inglés');
  });

  it.each([
    ['not-found', req('experience', 'no-existe', 'summary')],
    ['not-found', req('experience', 'exp-1', 'company')],
    ['not-missing', req('experience', 'exp-1', 'role')],
    ['not-missing', req('project', 'pr-1', 'summary')],
    ['no-source', req('curatedProfile', 'cp-1', 'headline')],
    ['no-source', req('curatedProfile', 'cp-1', 'description')],
    ['legacy-plain', req('education', 'ed-1', 'degree')],
  ] as const)('omite con %s', (reason, item) => {
    const result = resolveTranslationItems(content, [item]);
    expect(result.items).toEqual([]);
    expect(result.skipped).toEqual([{ ...item, reason }]);
  });

  it('los pedidos repetidos cuentan una vez y los ref no dejan huecos por los omitidos', () => {
    const { items, skipped } = resolveTranslationItems(content, [
      req('experience', 'exp-1', 'role'),
      req('experience', 'exp-1', 'summary'),
      req('experience', 'exp-1', 'summary'),
      req('project', 'pr-1', 'role'),
    ]);
    expect(skipped).toHaveLength(1);
    expect(items.map((item) => item.ref)).toEqual(['c1', 'c2']);
  });

  it('el catálogo de términos suma skills, tags y tecnologías', () => {
    expect(termCatalog(content)).toEqual(
      expect.arrayContaining(['Go', 'leadership', 'Kubernetes', 'Kafka']),
    );
  });
});

describe('toTaskSource', () => {
  it('lleva solo ref, rótulo fijo, tipo, original y términos', () => {
    const { items } = resolveTranslationItems(content, [
      req('experience', 'exp-1', 'summary'),
      req('experience', 'exp-1', 'highlights'),
    ]);
    const source = toTaskSource(items, 2);
    expect(source.sample).toBe(2);
    expect(source.fields[0]).toEqual({
      ref: 'c1',
      context: 'experiencia.resumen',
      kind: 'text',
      text: 'Lideré el equipo de Acme Pagos con CI/CD desde 2019.',
      keep: ['Acme Pagos', 'CI/CD'],
    });
    expect(source.fields[1].kind).toBe('list');
    expect(Array.isArray(source.fields[1].items)).toBe(true);
    expect(JSON.stringify(source)).not.toContain('exp-1');
  });
});
