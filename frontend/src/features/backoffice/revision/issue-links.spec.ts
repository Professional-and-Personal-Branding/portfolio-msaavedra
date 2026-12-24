import { describe, expect, it } from 'vitest';
import type { CvEntityType } from '../shared/admin-types';
import { issueHref } from './issue-links';

describe('issueHref (D12)', () => {
  // Los once tipos de entidad del contrato: si el backend suma uno, `Record` no compila.
  const expected: Record<CvEntityType, string> = {
    profile: '/admin/portada',
    language: '/admin/portada',
    experience: '/admin/experiencias?editar=abc',
    skillCategory: '/admin/skills?editar=abc',
    skill: '/admin/skills?editar=abc',
    education: '/admin/formacion?editar=abc',
    certification: '/admin/formacion?editar=abc',
    project: '/admin/proyectos?editar=abc',
    repository: '/admin/proyectos?editar=abc',
    socialLink: '/admin/proyectos?editar=abc',
    curatedProfile: '/admin/perfiles/abc',
  };

  it.each(Object.entries(expected) as Array<[CvEntityType, string]>)('%s → %s', (type, href) => {
    expect(issueHref(type, 'abc')).toBe(href);
  });

  it('cubre los once tipos', () => {
    expect(Object.keys(expected)).toHaveLength(11);
  });

  it('codifica el id en la URL', () => {
    expect(issueHref('experience', 'a b&c=d')).toBe('/admin/experiencias?editar=a%20b%26c%3Dd');
    expect(issueHref('curatedProfile', 'a/b')).toBe('/admin/perfiles/a%2Fb');
  });

  // add-curated-profile-health (D11): la pestaña donde se corrige cada hallazgo del perfil curado.
  describe('curatedProfile con code y field', () => {
    const href = (code: Parameters<typeof issueHref>[2], field: string | null = null) =>
      issueHref('curatedProfile', 'abc', code, field);

    it.each([
      'curated.orphan-reference',
      'curated.conflicting-reference',
      'curated.unmatched-filter-tag',
      'curated.no-experiences',
    ] as const)('Tag sin coincidencias y compañía: %s → ?tab=seleccion', (code) => {
      expect(href(code)).toBe('/admin/perfiles/abc?tab=seleccion');
    });

    it.each(['title', 'headline', 'description', 'roleType'])(
      'Traducción del título y compañía: i18n.missing-translation de %s → ?tab=identidad',
      (field) => {
        expect(href('i18n.missing-translation', field)).toBe('/admin/perfiles/abc?tab=identidad');
      },
    );

    it('una traducción de otro campo del perfil no lleva pestaña', () => {
      expect(href('i18n.missing-translation', 'techFocus')).toBe('/admin/perfiles/abc');
    });

    it.each(['section.single-item', 'section.empty'] as const)('%s → ?tab=diseno', (code) => {
      expect(href(code, 'sections')).toBe('/admin/perfiles/abc?tab=diseno');
    });

    it('Perfil sin visitas: curated.no-recent-views → ?tab=publicacion', () => {
      expect(href('curated.no-recent-views')).toBe('/admin/perfiles/abc?tab=publicacion');
    });

    it('cualquier otro código no lleva pestaña', () => {
      expect(href('url.invalid', 'url')).toBe('/admin/perfiles/abc');
      expect(issueHref('curatedProfile', 'abc')).toBe('/admin/perfiles/abc');
    });
  });

  it('Otros destinos sin cambios: el code y el field no alteran a los demás tipos', () => {
    expect(issueHref('experience', 'exp1', 'i18n.missing-translation', 'summary')).toBe(
      '/admin/experiencias?editar=exp1',
    );
    expect(issueHref('profile', 'p1', 'i18n.missing-translation', 'headline')).toBe(
      '/admin/portada',
    );
  });
});
