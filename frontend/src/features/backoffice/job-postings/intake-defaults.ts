import type { AdminCuratedProfile } from '../shared/admin-types';

/** Mensajes literales: los cita el manual y `manual:check` los busca en este archivo. */
export const INTAKE_DEFAULTS_MESSAGES = {
  noCandidates: 'Ningún perfil comparte tags con esta vacante.',
  candidatesError: 'No se pudieron cargar los perfiles sugeridos.',
  slugNamesCompany: 'Este slug nombra a la empresa: quien lo vea sabrá dónde te postulaste.',
} as const;

/** Los tokens de la empresa de menos de 3 caracteres dan falsos positivos y no se buscan (D6). */
const MIN_COMPANY_TOKEN_LENGTH = 3;

/** Misma normalización que `neutralSlugBase` del backend: NFKD sin diacríticos y `[a-z0-9]+`. */
function tokensOf(text: string): string[] {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token !== '');
}

/**
 * ¿El slug escrito nombra a la empresa de la vacante? (D9, pura). Cuenta un token del slug que
 * sea uno de la empresa (de 3 o más caracteres) o una secuencia contigua de tokens que, pegados,
 * lo formen (`mercado-libre` con la empresa `MercadoLibre`). Es solo un aviso: no bloquea.
 */
export function slugMentionsCompany(slug: string, company: string | null | undefined): boolean {
  if (!company) return false;
  const companyTokens = new Set(
    tokensOf(company).filter((token) => token.length >= MIN_COMPANY_TOKEN_LENGTH),
  );
  if (companyTokens.size === 0) return false;
  const slugTokens = tokensOf(slug);
  for (let start = 0; start < slugTokens.length; start += 1) {
    let joined = '';
    for (let end = start; end < slugTokens.length; end += 1) {
      joined += slugTokens[end];
      if (companyTokens.has(joined)) return true;
    }
  }
  return false;
}

function byCreatedAtDesc(a: AdminCuratedProfile, b: AdminCuratedProfile): number {
  return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
}

/** Perfiles creados desde la vacante, del más reciente al más antiguo (D10). */
export function profilesFromPosting(
  profiles: readonly AdminCuratedProfile[],
  postingId: string,
): AdminCuratedProfile[] {
  return profiles
    .filter((profile) => profile.sourceJobPostingId === postingId)
    .sort(byCreatedAtDesc);
}

/**
 * El perfil que **Registrar postulación** precarga junto a la vacante (D10): el no archivado más
 * reciente creado desde ella, o `null` si no hay.
 */
export function profileForRegistration(
  profiles: readonly AdminCuratedProfile[],
  postingId: string,
): AdminCuratedProfile | null {
  return profilesFromPosting(profiles, postingId).find((profile) => !profile.archivedAt) ?? null;
}

/** URL de **Registrar postulación** desde una vacante: con el perfil si hay uno vigente. */
export function registerFromPostingUrl(postingId: string, profileId: string | null): string {
  const base = `/admin/postulaciones?nueva=1&vacante=${encodeURIComponent(postingId)}`;
  return profileId ? `${base}&perfil=${encodeURIComponent(profileId)}` : base;
}

/** URL de **Registrar postulación** desde Publicación: con la vacante de origen si la hay. */
export function registerFromProfileUrl(profileId: string, postingId: string | null): string {
  const base = `/admin/postulaciones?nueva=1&perfil=${encodeURIComponent(profileId)}`;
  return postingId ? `${base}&vacante=${encodeURIComponent(postingId)}` : base;
}
