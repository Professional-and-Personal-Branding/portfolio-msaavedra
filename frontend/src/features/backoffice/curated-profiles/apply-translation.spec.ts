import { describe, expect, it } from 'vitest';
import type { AdminProfile } from '../shared/admin-types';
import { toPortadaDraft, toReplaceBody } from '../portada/portada-draft';
import { buildApplyRequest, ENTITY_QUERY_KEYS, type TranslatableEntity } from './apply-translation';

const PROFILE: AdminProfile = {
  id: 'pf-1',
  fullName: 'Alex Rivera',
  headline: { es: 'Ingeniera', en: 'Engineer' },
  summary: { es: 'Resumen en español', en: '' },
  email: 'alex@example.com',
  phone: null,
  location: 'Buenos Aires',
  timezone: 'GMT-3',
  yearsOfExperience: 10,
  availability: {
    modality: { es: 'Remoto', en: '' },
    contractType: { es: 'Relación de dependencia', en: 'Employment' },
    startDate: null,
  },
};

describe('buildApplyRequest — rutas y métodos', () => {
  const cases: Array<[TranslatableEntity, string, string]> = [
    ['curatedProfile', 'title', '/api/admin/curated-profiles/x1'],
    ['language', 'level', '/api/admin/languages/x1'],
    ['experience', 'summary', '/api/admin/experiences/x1'],
    ['skillCategory', 'name', '/api/admin/skill-categories/x1'],
    ['project', 'role', '/api/admin/projects/x1'],
    ['repository', 'description', '/api/admin/featured-repositories/x1'],
    ['education', 'degree', '/api/admin/education/x1'],
    ['certification', 'name', '/api/admin/certifications/x1'],
    ['socialLink', 'label', '/api/admin/social-links/x1'],
  ];

  it.each(cases)('%s va por PATCH a %s', (entity, field, path) => {
    const request = buildApplyRequest({ entity, id: 'x1', field }, 'Hola', 'Hello');
    expect(request).toEqual({
      method: 'PATCH',
      path,
      body: { [field]: { es: 'Hola', en: 'Hello' } },
    });
  });

  it('el perfil base va por PUT a /api/admin/profile', () => {
    const request = buildApplyRequest(
      { entity: 'profile', id: 'pf-1', field: 'summary' },
      'Resumen en español',
      'Summary in English',
      PROFILE,
    );
    expect(request.method).toBe('PUT');
    expect(request.path).toBe('/api/admin/profile');
  });

  it('cada una de las diez entidades tiene sus claves de consulta', () => {
    expect(Object.keys(ENTITY_QUERY_KEYS)).toHaveLength(10);
  });
});

describe('buildApplyRequest — cuerpos', () => {
  it('los logros viajan como lista en los dos idiomas', () => {
    const request = buildApplyRequest(
      { entity: 'experience', id: 'e1', field: 'highlights' },
      ['Uno', 'Dos'],
      ['One', 'Two'],
    );
    expect(request.body).toEqual({ highlights: { es: ['Uno', 'Dos'], en: ['One', 'Two'] } });
  });

  it('el perfil base cambia solo el campo pedido sobre el cuerpo leído', () => {
    const before = toReplaceBody(toPortadaDraft(PROFILE));
    const { body } = buildApplyRequest(
      { entity: 'profile', id: 'pf-1', field: 'summary' },
      'Resumen en español',
      'Summary in English',
      PROFILE,
    );
    expect(body).toEqual({
      ...before,
      summary: { es: 'Resumen en español', en: 'Summary in English' },
    });
  });

  it('availability.modality se cambia anidado y deja intacto el resto de la disponibilidad', () => {
    const before = toReplaceBody(toPortadaDraft(PROFILE));
    const { body } = buildApplyRequest(
      { entity: 'profile', id: 'pf-1', field: 'availability.modality' },
      'Remoto',
      'Remote',
      PROFILE,
    );
    expect(body).toEqual({
      ...before,
      availability: { ...before.availability, modality: { es: 'Remoto', en: 'Remote' } },
    });
  });

  it('un campo del perfil base fuera del catálogo se rechaza', () => {
    expect(() =>
      buildApplyRequest({ entity: 'profile', id: 'pf-1', field: 'email' }, 'a', 'b', PROFILE),
    ).toThrow(/no se puede traducir/);
  });

  it('el perfil base sin el perfil leído se rechaza', () => {
    expect(() =>
      buildApplyRequest({ entity: 'profile', id: 'pf-1', field: 'summary' }, 'a', 'b'),
    ).toThrow(/perfil leído/);
  });
});
