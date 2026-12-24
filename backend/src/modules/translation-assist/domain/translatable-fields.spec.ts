import { detectMissingTranslations } from '../../curated-profile/application/services/detect-missing-translations';
import type { MissingTranslationsInput } from '../../curated-profile/application/services/detect-missing-translations';
import {
  ENTITY_LABELS,
  fieldLabel,
  findTranslatableField,
  TRANSLATABLE_ENTITIES,
  TRANSLATABLE_FIELDS,
} from './translatable-fields';

const es = (value: string) => ({ es: value, en: '' });
const esList = { es: ['uno'], en: [] as string[] };

/** Todos los campos bilingües con contenido en ES y vacíos en EN, para que `detect` los reporte todos. */
function everythingMissing(): MissingTranslationsInput {
  const input = {
    locale: 'en',
    curated: {
      id: 'cp',
      title: es('t'),
      headline: es('h'),
      description: es('d'),
      roleType: es('r'),
    },
    profile: {
      id: 'pf',
      headline: es('h'),
      summary: es('s'),
      availability: { modality: es('m'), contractType: es('c'), startDate: es('i') },
      languages: [{ id: 'l1', nameI18n: es('n'), level: es('v'), detail: es('d') }],
    },
    experiences: [{ id: 'e1', role: es('r'), summary: es('s'), highlights: esList }],
    skillCategories: [{ id: 'sc1', name: es('n') }],
    projects: [{ id: 'p1', role: es('r'), summary: es('s') }],
    repositories: [{ id: 'r1', description: es('d') }],
    education: [{ id: 'ed1', degree: es('d') }],
    certifications: [{ id: 'ce1', name: es('n') }],
    socialLinks: [{ id: 's1', label: es('l'), description: es('d') }],
  };
  return input as unknown as MissingTranslationsInput;
}

describe('catálogo de campos traducibles (D1)', () => {
  it('coincide exactamente con los campos que recorre detectMissingTranslations', () => {
    const detected = detectMissingTranslations(everythingMissing())
      .map((item) => `${item.entity}.${item.field}`)
      .sort();
    const catalog = TRANSLATABLE_ENTITIES.flatMap((entity) =>
      Object.keys(TRANSLATABLE_FIELDS[entity]).map((field) => `${entity}.${field}`),
    ).sort();
    expect(catalog).toEqual(detected);
  });

  it('solo highlights es una lista', () => {
    const lists = TRANSLATABLE_ENTITIES.flatMap((entity) =>
      Object.entries(TRANSLATABLE_FIELDS[entity])
        .filter(([, spec]) => spec.kind === 'list')
        .map(([field]) => `${entity}.${field}`),
    );
    expect(lists).toEqual(['experience.highlights']);
  });

  it('cada entidad tiene su nombre y cada campo su contexto, único y sin datos del CV', () => {
    const contexts = TRANSLATABLE_ENTITIES.flatMap((entity) =>
      Object.values(TRANSLATABLE_FIELDS[entity]).map((spec) => spec.context),
    );
    expect(new Set(contexts).size).toBe(contexts.length);
    for (const context of contexts) expect(context).toMatch(/^[a-z-]+\.[a-z-]+$/);
    for (const entity of TRANSLATABLE_ENTITIES) expect(ENTITY_LABELS[entity]).toBeTruthy();
  });

  it('findTranslatableField rechaza lo que no es del catálogo', () => {
    expect(findTranslatableField('experience', 'summary')?.kind).toBe('text');
    expect(findTranslatableField('experience', 'company')).toBeUndefined();
    expect(findTranslatableField('experience', 'constructor')).toBeUndefined();
    expect(findTranslatableField('theme', 'name')).toBeUndefined();
  });

  it('fieldLabel arma «Entidad · Campo»', () => {
    expect(fieldLabel('experience', 'summary')).toBe('Experiencias · Resumen');
    expect(fieldLabel('experience', 'highlights')).toBe('Experiencias · Logros');
    expect(fieldLabel('profile', 'availability.modality')).toBe(
      'Perfil base · Disponibilidad: modalidad',
    );
  });
});
