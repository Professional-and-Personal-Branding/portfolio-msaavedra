import { describe, expect, it } from 'vitest';
import { makeAdminCuratedProfile } from '@/test/fixtures/admin';
import {
  profileForRegistration,
  profilesFromPosting,
  registerFromPostingUrl,
  registerFromProfileUrl,
  slugMentionsCompany,
} from './intake-defaults';

describe('slugMentionsCompany', () => {
  it('un slug con un token de la empresa lo nombra', () => {
    expect(slugMentionsCompany('acme-tech-lead', 'Acme Ejemplo')).toBe(true);
    expect(slugMentionsCompany('tech-lead-ejemplo', 'Acme Ejemplo')).toBe(true);
  });

  it('un slug del puesto no la nombra', () => {
    expect(slugMentionsCompany('tech-lead-java', 'Acme Ejemplo')).toBe(false);
  });

  it('los tokens de la empresa de menos de 3 caracteres no cuentan', () => {
    expect(slugMentionsCompany('go-backend', 'Go')).toBe(false);
    expect(slugMentionsCompany('ab-backend', 'AB Co')).toBe(false);
  });

  it('detecta la empresa pegada aunque el slug la parta', () => {
    expect(slugMentionsCompany('mercado-libre-backend', 'MercadoLibre')).toBe(true);
  });

  it('sin empresa o con slug vacío no hay aviso; ignora tildes y mayúsculas', () => {
    expect(slugMentionsCompany('acme', null)).toBe(false);
    expect(slugMentionsCompany('acme', '')).toBe(false);
    expect(slugMentionsCompany('', 'Acme')).toBe(false);
    expect(slugMentionsCompany('panaderia-lider', 'Panadería Ñandú')).toBe(true);
  });
});

describe('perfiles creados desde una vacante', () => {
  const profiles = [
    makeAdminCuratedProfile({
      id: 'a',
      sourceJobPostingId: 'jp-1',
      createdAt: '2026-12-01T10:00:00.000Z',
    }),
    makeAdminCuratedProfile({
      id: 'b',
      sourceJobPostingId: 'jp-1',
      createdAt: '2026-12-03T10:00:00.000Z',
    }),
    makeAdminCuratedProfile({
      id: 'c',
      sourceJobPostingId: 'jp-2',
      createdAt: '2026-12-04T10:00:00.000Z',
    }),
    makeAdminCuratedProfile({ id: 'd', sourceJobPostingId: null }),
  ];

  it('profilesFromPosting filtra por vacante y ordena del más reciente al más antiguo', () => {
    expect(profilesFromPosting(profiles, 'jp-1').map((p) => p.id)).toEqual(['b', 'a']);
    expect(profilesFromPosting(profiles, 'jp-9')).toEqual([]);
  });

  it('profileForRegistration elige el no archivado más reciente', () => {
    expect(profileForRegistration(profiles, 'jp-1')?.id).toBe('b');
    const archivedNewest = profiles.map((p) =>
      p.id === 'b' ? { ...p, archivedAt: '2026-12-05T10:00:00.000Z' } : p,
    );
    expect(profileForRegistration(archivedNewest, 'jp-1')?.id).toBe('a');
  });

  it('con solo archivados, o ninguno, devuelve null', () => {
    const onlyArchived = profiles
      .filter((p) => p.id === 'a')
      .map((p) => ({ ...p, archivedAt: '2026-12-05T10:00:00.000Z' }));
    expect(profileForRegistration(onlyArchived, 'jp-1')).toBeNull();
    expect(profileForRegistration(profiles, 'jp-9')).toBeNull();
  });
});

describe('URL de Registrar postulación', () => {
  it('desde la vacante suma el perfil solo si hay uno', () => {
    expect(registerFromPostingUrl('jp-1', null)).toBe('/admin/postulaciones?nueva=1&vacante=jp-1');
    expect(registerFromPostingUrl('jp-1', 'cp-9')).toBe(
      '/admin/postulaciones?nueva=1&vacante=jp-1&perfil=cp-9',
    );
  });

  it('desde Publicación suma la vacante de origen solo si la hay', () => {
    expect(registerFromProfileUrl('cp-1', null)).toBe('/admin/postulaciones?nueva=1&perfil=cp-1');
    expect(registerFromProfileUrl('cp-1', 'jp-1')).toBe(
      '/admin/postulaciones?nueva=1&perfil=cp-1&vacante=jp-1',
    );
  });
});
