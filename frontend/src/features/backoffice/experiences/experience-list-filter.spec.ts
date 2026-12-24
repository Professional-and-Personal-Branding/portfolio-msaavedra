import { describe, expect, it } from 'vitest';
import { makeAdminExperience } from '@/test/fixtures/admin';
import { filterExperiences } from './experience-list-filter';

const cobalto = makeAdminExperience({
  id: 'e1',
  company: 'Cobalto Ejemplo',
  role: { es: 'Líder técnico', en: 'Tech lead' },
  technologies: ['Kotlin', 'Spring'],
  tags: ['jvm'],
});
const brujula = makeAdminExperience({
  id: 'e2',
  company: 'Brújula Demo',
  role: { es: 'Desarrolladora', en: 'Developer' },
  technologies: ['Spring'],
  tags: ['backend'],
});
const terracota = makeAdminExperience({
  id: 'e3',
  company: 'Terracota Demo',
  role: { es: 'Analista', en: 'Analyst' },
  technologies: [],
  tags: [],
  visible: false,
});
const ALL = [cobalto, brujula, terracota];
const ids = (list: { id: string }[]) => list.map((experience) => experience.id);

describe('filterExperiences', () => {
  it('sin filtros devuelve todas en el mismo orden', () => {
    expect(ids(filterExperiences(ALL, { q: '', estado: 'todas' }))).toEqual(['e1', 'e2', 'e3']);
  });

  it('Buscar por tecnología conserva el orden relativo', () => {
    expect(ids(filterExperiences(ALL, { q: 'spring', estado: 'todas' }))).toEqual(['e1', 'e2']);
  });

  it('Sin tildes ni mayúsculas: «brujula» encuentra «Brújula Demo»', () => {
    expect(ids(filterExperiences(ALL, { q: 'brujula', estado: 'todas' }))).toEqual(['e2']);
  });

  it('busca por rol en inglés y en español, y por tag', () => {
    expect(ids(filterExperiences(ALL, { q: 'tech lead', estado: 'todas' }))).toEqual(['e1']);
    expect(ids(filterExperiences(ALL, { q: 'analista', estado: 'todas' }))).toEqual(['e3']);
    expect(ids(filterExperiences(ALL, { q: 'jvm', estado: 'todas' }))).toEqual(['e1']);
  });

  it('Solo las ocultas', () => {
    expect(ids(filterExperiences(ALL, { q: '', estado: 'ocultas' }))).toEqual(['e3']);
  });

  it('Solo las visibles y combinadas con la búsqueda', () => {
    expect(ids(filterExperiences(ALL, { q: '', estado: 'visibles' }))).toEqual(['e1', 'e2']);
    expect(ids(filterExperiences(ALL, { q: 'demo', estado: 'visibles' }))).toEqual(['e2']);
  });
});
