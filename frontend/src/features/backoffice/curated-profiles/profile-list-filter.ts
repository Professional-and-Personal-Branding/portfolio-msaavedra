import { es, type AdminCuratedProfile } from '../shared/admin-types';
import { matchesQuery } from '../shared/text-match';

/** Valores de `?estado=` de la lista de perfiles (D2 de `add-admin-list-toolbar`). */
export const PROFILE_STATE_FILTERS = ['activos', 'archivados', 'todos'] as const;
export type ProfileStateFilter = (typeof PROFILE_STATE_FILTERS)[number];
export const DEFAULT_PROFILE_STATE: ProfileStateFilter = 'activos';

export const PROFILE_STATE_LABELS: Readonly<Record<ProfileStateFilter, string>> = {
  activos: 'Activos',
  archivados: 'Archivados',
  todos: 'Todos',
};

/** Valores de `?agrupar=`: `rol` agrupa por tipo de rol, `no` es la lista plana (por defecto). */
export const PROFILE_GROUP_OPTIONS = ['rol', 'no'] as const;
export type ProfileGroupOption = (typeof PROFILE_GROUP_OPTIONS)[number];

export interface ProfileListFilter {
  q: string;
  estado: ProfileStateFilter;
}

/** Título (ES y EN), slug, tipo de rol (ES y EN) y tecnología destacada (D4). Conserva el orden de la API. */
export function filterProfiles(
  profiles: readonly AdminCuratedProfile[],
  { q, estado }: ProfileListFilter,
): AdminCuratedProfile[] {
  return profiles.filter((profile) => {
    const archived = profile.archivedAt !== null;
    if (estado === 'activos' && archived) return false;
    if (estado === 'archivados' && !archived) return false;
    return matchesQuery(q, [
      profile.title.es,
      profile.title.en,
      profile.slug,
      profile.roleType?.es,
      profile.roleType?.en,
      profile.techFocus,
    ]);
  });
}

export interface ProfileGroup {
  /** Tipo de rol en español; `null` es el grupo «Sin tipo de rol». */
  roleType: string | null;
  profiles: AdminCuratedProfile[];
}

/**
 * Agrupa por tipo de rol en orden de primera aparición, con el grupo sin tipo de rol primero (como
 * la navegación pública). No genera grupos vacíos: se agrupa lo ya filtrado (D4).
 */
export function groupProfilesByRole(profiles: readonly AdminCuratedProfile[]): ProfileGroup[] {
  const withoutRole: AdminCuratedProfile[] = [];
  const groups = new Map<string, AdminCuratedProfile[]>();
  for (const profile of profiles) {
    // La API manda `{}` (sin `es` ni `en`) para un perfil sin tipo de rol, no solo `null`.
    const role = es(profile.roleType).trim();
    if (!role) {
      withoutRole.push(profile);
      continue;
    }
    const bucket = groups.get(role);
    if (bucket) bucket.push(profile);
    else groups.set(role, [profile]);
  }
  return [
    ...(withoutRole.length > 0 ? [{ roleType: null, profiles: withoutRole }] : []),
    ...[...groups].map(([roleType, grouped]) => ({ roleType, profiles: grouped })),
  ];
}
