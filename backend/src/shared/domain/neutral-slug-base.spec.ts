import fc from 'fast-check';
import { companyTokens, neutralSlugBase } from './neutral-slug-base';

/** Misma forma que `SLUG_REGEX` de `curated-profile` (el módulo no lo importa, D19). */
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

describe('neutralSlugBase (D6)', () => {
  it('los cuatro ejemplos de la tabla', () => {
    expect(
      neutralSlugBase({
        title: 'Tech Lead Java en Acme Ejemplo',
        company: 'Acme Ejemplo',
        tags: ['java'],
      }),
    ).toBe('tech-lead-java');
    expect(neutralSlugBase({ title: 'Senior Backend Engineer @ Globex', company: 'Globex' })).toBe(
      'senior-backend-engineer',
    );
    expect(
      neutralSlugBase({ title: 'Globex', company: 'Globex', tags: ['java', 'spring-boot'] }),
    ).toBe('java');
    expect(neutralSlugBase({ title: 'Backend Engineer', company: null })).toBe('backend-engineer');
  });

  it('quita los conectores de los bordes y conserva los del medio', () => {
    expect(neutralSlugBase({ title: 'Líder de Plataforma para Acme', company: 'Acme' })).toBe(
      'lider-de-plataforma',
    );
    expect(neutralSlugBase({ title: 'Engineer at Acme and', company: 'Acme' })).toBe('engineer');
    expect(neutralSlugBase({ title: 'Con Backend with Frontend en', company: null })).toBe(
      'backend-with-frontend',
    );
  });

  it('quita la empresa pegada aunque el puesto la escriba partida', () => {
    expect(
      neutralSlugBase({ title: 'Backend Engineer Mercado Libre', company: 'MercadoLibre' }),
    ).toBe('backend-engineer');
  });

  it('quita la empresa al principio, en el medio y con otro orden', () => {
    expect(neutralSlugBase({ title: 'Acme — Backend Engineer', company: 'Acme Ejemplo' })).toBe(
      'backend-engineer',
    );
    expect(neutralSlugBase({ title: 'Backend Acme Engineer', company: 'Acme' })).toBe(
      'backend-engineer',
    );
  });

  it('ignora los tokens de la empresa de menos de 3 caracteres', () => {
    expect(companyTokens('AB Go')).toEqual([]);
    expect(neutralSlugBase({ title: 'Go Backend', company: 'Go' })).toBe('go-backend');
  });

  it('corta a 60 caracteres en un guion', () => {
    const slug = neutralSlugBase({
      title: 'Senior Software Engineer Platform Infrastructure Team Lead Principal',
    });
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith('-')).toBe(false);
    expect(slug).toBe('senior-software-engineer-platform-infrastructure-team-lead');
  });

  it('una sola palabra larguísima se corta a 60 igual', () => {
    expect(neutralSlugBase({ title: 'x'.repeat(100) })).toBe('x'.repeat(60));
  });

  it('respaldo por el primer tag normalizado y después por «perfil»', () => {
    expect(neutralSlugBase({ title: '***', tags: ['', 'Spring Boot'] })).toBe('spring-boot');
    expect(neutralSlugBase({ title: 'Acme', company: 'Acme' })).toBe('perfil');
    expect(neutralSlugBase({ title: '' })).toBe('perfil');
  });

  it('propiedad: cumple SLUG_REGEX, mide 60 o menos y no nombra a la empresa', () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 120 }),
        fc.option(fc.string({ maxLength: 60 })),
        (title, company) => {
          const slug = neutralSlugBase({ title, company });
          expect(SLUG_REGEX.test(slug)).toBe(true);
          expect(slug.length).toBeLessThanOrEqual(60);
          const hasRole = slug !== 'perfil';
          if (hasRole) {
            const tokens = new Set(slug.split('-'));
            for (const token of companyTokens(company)) expect(tokens.has(token)).toBe(false);
          }
        },
      ),
    );
  });
});
