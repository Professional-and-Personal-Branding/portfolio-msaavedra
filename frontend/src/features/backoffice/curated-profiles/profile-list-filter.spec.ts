import { describe, expect, it } from 'vitest';
import { makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { filterProfiles, groupProfilesByRole } from './profile-list-filter';

const backend = makeAdminCuratedProfile({
  id: 'p1',
  slug: 'ejemplo-backend',
  title: { es: 'Backend Ejemplo', en: 'Example Backend' },
  roleType: { es: 'Backend', en: 'Backend' },
  techFocus: 'Spring',
});
const fullstack = makeAdminCuratedProfile({
  id: 'p2',
  slug: 'ejemplo-fullstack',
  title: { es: 'Fullstack Ejemplo' },
  roleType: { es: 'Fullstack', en: 'Full-stack' },
  techFocus: null,
});
const todo = makeAdminCuratedProfile({
  id: 'p3',
  slug: 'all',
  title: { es: 'Todo' },
  roleType: null,
  techFocus: null,
});
const dirigido = makeAdminCuratedProfile({
  id: 'p4',
  slug: 'ejemplo-dirigido',
  title: { es: 'Dirigido' },
  roleType: { es: 'Backend', en: 'Backend' },
});
const archivado = makeAdminCuratedProfile({
  id: 'p5',
  slug: 'ejemplo-archivado',
  title: { es: 'Viejo' },
  roleType: { es: 'Backend', en: 'Backend' },
  archivedAt: '2026-10-01T00:00:00.000Z',
});
const ALL = [backend, fullstack, todo, dirigido, archivado];
const ids = (list: { id: string }[]) => list.map((profile) => profile.id);

describe('filterProfiles', () => {
  it('Archivados ocultos por defecto', () => {
    expect(ids(filterProfiles(ALL, { q: '', estado: 'activos' }))).toEqual([
      'p1',
      'p2',
      'p3',
      'p4',
    ]);
  });

  it('Archivados', () => {
    expect(ids(filterProfiles(ALL, { q: '', estado: 'archivados' }))).toEqual(['p5']);
  });

  it('Todos conserva el orden de la API', () => {
    expect(ids(filterProfiles(ALL, { q: '', estado: 'todos' }))).toEqual([
      'p1',
      'p2',
      'p3',
      'p4',
      'p5',
    ]);
  });

  it('Buscar por tipo de rol', () => {
    expect(ids(filterProfiles(ALL, { q: 'fullstack', estado: 'activos' }))).toEqual(['p2']);
    expect(ids(filterProfiles(ALL, { q: 'full-stack', estado: 'activos' }))).toEqual(['p2']);
  });

  it('Buscar por slug', () => {
    expect(ids(filterProfiles(ALL, { q: 'dirigido', estado: 'activos' }))).toEqual(['p4']);
  });

  it('busca en el título en inglés', () => {
    expect(ids(filterProfiles(ALL, { q: 'example back', estado: 'activos' }))).toEqual(['p1']);
  });

  it('busca en techFocus', () => {
    expect(ids(filterProfiles(ALL, { q: 'spring', estado: 'activos' }))).toEqual(['p1']);
  });

  it('un perfil con roleType nulo no rompe la búsqueda', () => {
    expect(ids(filterProfiles(ALL, { q: 'todo', estado: 'activos' }))).toEqual(['p3']);
  });

  it('combina búsqueda y estado', () => {
    expect(ids(filterProfiles(ALL, { q: 'backend', estado: 'archivados' }))).toEqual(['p5']);
  });
});

describe('groupProfilesByRole', () => {
  it('Agrupar: «Sin tipo de rol» primero y orden de primera aparición', () => {
    const groups = groupProfilesByRole([fullstack, backend, todo, dirigido]);
    expect(groups.map((group) => group.roleType)).toEqual([null, 'Fullstack', 'Backend']);
    expect(ids(groups[2]?.profiles ?? [])).toEqual(['p1', 'p4']);
  });

  it('descarta los grupos sin filas', () => {
    expect(groupProfilesByRole([])).toEqual([]);
    expect(groupProfilesByRole([backend]).map((group) => group.roleType)).toEqual(['Backend']);
  });

  it('un roleType vacío `{}` (como manda la API para `all`) cae en «sin tipo de rol»', () => {
    const vacio = makeAdminCuratedProfile({ id: 'p7', roleType: {} as { es: string } });
    expect(groupProfilesByRole([vacio, backend]).map((group) => group.roleType)).toEqual([
      null,
      'Backend',
    ]);
    expect(ids(filterProfiles([vacio], { q: 'zzz', estado: 'todos' }))).toEqual([]);
  });

  it('un tipo de rol en blanco cae en «sin tipo de rol»', () => {
    const blank = makeAdminCuratedProfile({ id: 'p6', roleType: { es: '  ' } });
    expect(groupProfilesByRole([blank])[0]?.roleType).toBeNull();
  });
});
