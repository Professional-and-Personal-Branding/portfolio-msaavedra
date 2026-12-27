import type { components } from '@/shared/types/api';
import type { AdminProfile, LocalizedText } from '../shared/admin-types';
import { toPortadaDraft, toReplaceBody, type PortadaDraft } from '../portada/portada-draft';

export type TranslatableEntity = components['schemas']['TranslatableEntity'];

/** Qué campo de qué entidad se aplica: la misma referencia que devuelve la propuesta. */
export interface ApplyTarget {
  entity: TranslatableEntity;
  id: string;
  field: string;
}

/** Una escritura ya armada: método, ruta y cuerpo. No hay rutas nuevas (D16): son las de siempre. */
export interface ApplyRequest {
  method: 'PATCH' | 'PUT';
  path: string;
  body: Record<string, unknown>;
}

/** Segmento de la ruta `/api/admin/<segmento>/:id` de cada entidad con `PATCH` por id. */
const COLLECTIONS: Readonly<Record<Exclude<TranslatableEntity, 'profile'>, string>> = {
  curatedProfile: 'curated-profiles',
  language: 'languages',
  experience: 'experiences',
  skillCategory: 'skill-categories',
  project: 'projects',
  repository: 'featured-repositories',
  education: 'education',
  certification: 'certifications',
  socialLink: 'social-links',
};

/** Campos del perfil base que viven en el borrador de la Portada. */
const PROFILE_DRAFT_FIELDS: Readonly<Record<string, keyof PortadaDraft>> = {
  headline: 'headline',
  summary: 'summary',
  'availability.modality': 'modality',
  'availability.contractType': 'contractType',
  'availability.startDate': 'startDate',
};

/**
 * Cuerpo `PUT` del perfil base (D16): el perfil recién leído con un solo campo cambiado. El `PUT`
 * reemplaza todo, así que parte del dato guardado y no del que el diálogo vio al abrirse.
 */
export function buildProfileReplaceBody(
  profile: AdminProfile,
  field: string,
  source: string,
  valueEn: string,
): Record<string, unknown> {
  const key = PROFILE_DRAFT_FIELDS[field];
  if (key === undefined) throw new Error(`El campo del perfil base no se puede traducir: ${field}`);
  const draft = toPortadaDraft(profile);
  const next: LocalizedText = { es: source, en: valueEn };
  return { ...toReplaceBody({ ...draft, [key]: next }) };
}

/**
 * Del faltante y el texto aceptado a la escritura existente (D16). `source` es el español que
 * devolvió la propuesta; `valueEn`, lo que el dueño dejó en el campo. Los logros (`highlights`)
 * viajan como lista. El perfil base exige el perfil leído justo antes (`profile`).
 */
export function buildApplyRequest(
  target: ApplyTarget,
  source: string | string[],
  valueEn: string | string[],
  profile?: AdminProfile,
): ApplyRequest {
  if (target.entity === 'profile') {
    if (profile === undefined || typeof source !== 'string' || typeof valueEn !== 'string') {
      throw new Error('El perfil base se aplica con el perfil leído y un texto');
    }
    return {
      method: 'PUT',
      path: '/api/admin/profile',
      body: buildProfileReplaceBody(profile, target.field, source, valueEn),
    };
  }
  return {
    method: 'PATCH',
    path: `/api/admin/${COLLECTIONS[target.entity]}/${target.id}`,
    body: { [target.field]: { es: source, en: valueEn } },
  };
}

/** Claves del panel a invalidar tras aplicar una entidad (el preview siempre se invalida aparte). */
export const ENTITY_QUERY_KEYS: Readonly<Record<TranslatableEntity, readonly string[]>> = {
  curatedProfile: ['admin', 'curated-profiles'],
  profile: ['admin', 'profile'],
  language: ['admin', 'languages'],
  experience: ['admin', 'experiences'],
  skillCategory: ['admin', 'skill-categories'],
  project: ['admin', 'projects'],
  repository: ['admin', 'featured-repositories'],
  education: ['admin', 'education'],
  certification: ['admin', 'certifications'],
  socialLink: ['admin', 'social-links'],
};
