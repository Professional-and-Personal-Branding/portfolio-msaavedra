import type { CvEntityType, CuratedProfileHealthCheckCode } from '../shared/admin-types';
import { EDIT_PARAM } from '../shared/use-edit-param';

/** Pestañas de la ficha del perfil curado (`?tab=`, change `add-profile-builder-tabs`). */
type BuilderTab = 'identidad' | 'seleccion' | 'diseno' | 'publicacion';

/** Campos del perfil curado que se editan en la pestaña Identidad. */
const IDENTITY_FIELDS: ReadonlySet<string> = new Set([
  'title',
  'headline',
  'description',
  'roleType',
]);

/**
 * Pestaña de la ficha donde se corrige un hallazgo de un perfil curado (D11 de
 * `add-curated-profile-health`); `null` si no hay una pestaña mejor que la de siempre (Identidad).
 */
export function builderTabFor(
  code: CuratedProfileHealthCheckCode | undefined,
  field: string | null | undefined,
): BuilderTab | null {
  switch (code) {
    case 'curated.orphan-reference':
    case 'curated.conflicting-reference':
    case 'curated.unmatched-filter-tag':
    case 'curated.no-experiences':
      return 'seleccion';
    case 'i18n.missing-translation':
      return field != null && IDENTITY_FIELDS.has(field) ? 'identidad' : null;
    case 'section.single-item':
    case 'section.empty':
      return 'diseno';
    case 'curated.no-recent-views':
      return 'publicacion';
    default:
      return null;
  }
}

/**
 * Destino del enlace «Abrir» de un hallazgo (D12 de `add-cv-consistency-rules`). Las pantallas de
 * listas abren el diálogo del ítem con `?editar=<id>`; el perfil curado tiene ficha propia y, con
 * el `code` y el `field` del hallazgo, se abre en la pestaña donde se corrige (D11 de
 * `add-curated-profile-health`). Sin ellos, el destino es el de siempre.
 */
export function issueHref(
  entityType: CvEntityType,
  entityId: string,
  code?: CuratedProfileHealthCheckCode,
  field?: string | null,
): string {
  const id = encodeURIComponent(entityId);
  switch (entityType) {
    case 'profile':
    case 'language':
      return '/admin/portada';
    case 'experience':
      return `/admin/experiencias?${EDIT_PARAM}=${id}`;
    case 'skillCategory':
    case 'skill':
      return `/admin/skills?${EDIT_PARAM}=${id}`;
    case 'education':
    case 'certification':
      return `/admin/formacion?${EDIT_PARAM}=${id}`;
    case 'project':
    case 'repository':
    case 'socialLink':
      return `/admin/proyectos?${EDIT_PARAM}=${id}`;
    case 'curatedProfile': {
      const tab = builderTabFor(code, field);
      return tab === null ? `/admin/perfiles/${id}` : `/admin/perfiles/${id}?tab=${tab}`;
    }
  }
}
