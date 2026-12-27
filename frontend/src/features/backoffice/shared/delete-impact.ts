import { formatCount } from '@/shared/i18n/plural';
import type { AdminCuratedProfile } from './admin-types';

/** Qué se va a borrar: decide el sustantivo de las líneas del diálogo (D3). */
export type DeleteImpactKind = 'experience' | 'skill' | 'skill-category' | 'project' | 'repository';

export interface ProfileRef {
  id: string;
  /** Título en español, como el resto del panel. */
  title: string;
}

export interface DeleteImpact {
  /** Perfiles vivos con algún id en `includeIds` y ninguno de los ids en `excludeIds`. */
  including: ProfileRef[];
  /** Perfiles vivos con algún id en `excludeIds`. */
  excluding: ProfileRef[];
  /** Perfiles archivados con alguna referencia (no se nombran: Revisión tampoco los mira). */
  archived: number;
}

/** Tope de perfiles nombrados en una línea (D3). */
export const MAX_NAMED_PROFILES = 5;

type ProfileRefs = Pick<
  AdminCuratedProfile,
  'id' | 'title' | 'includeIds' | 'excludeIds' | 'archivedAt'
>;

/**
 * Cruza los ids que se van a borrar con los `includeIds` y `excludeIds` de los perfiles curados
 * (D1 de `add-safe-delete-with-impact`). `excludeIds` gana, como en `selectByTags`: un perfil
 * cuenta en `including` solo si el id no está también excluido. Con varios ids (una categoría y
 * sus skills) un perfil puede quedar en los dos arreglos.
 */
export function computeDeleteImpact(
  ids: readonly string[],
  profiles: readonly ProfileRefs[],
): DeleteImpact {
  const targets = new Set(ids);
  const impact: DeleteImpact = { including: [], excluding: [], archived: 0 };
  for (const profile of profiles) {
    const included = profile.includeIds.some(
      (id) => targets.has(id) && !profile.excludeIds.includes(id),
    );
    const excluded = profile.excludeIds.some((id) => targets.has(id));
    if (!included && !excluded) continue;
    if (profile.archivedAt !== null) {
      impact.archived += 1;
      continue;
    }
    const ref = { id: profile.id, title: profile.title.es };
    if (included) impact.including.push(ref);
    if (excluded) impact.excluding.push(ref);
  }
  return impact;
}

/** Sustantivo con demostrativo de cada tipo; la categoría habla de sus skills. */
const NOUN: Record<DeleteImpactKind, string> = {
  experience: 'esta experiencia',
  skill: 'esta skill',
  'skill-category': 'alguna de sus skills',
  project: 'este proyecto',
  repository: 'este repositorio',
};

/** «A», «A y B», «A, B y C»; con más de cinco, cinco nombres y «y N más». */
function nameProfiles(profiles: readonly ProfileRef[]): string {
  const titles = profiles.map((profile) => profile.title);
  if (titles.length > MAX_NAMED_PROFILES) {
    const shown = titles.slice(0, MAX_NAMED_PROFILES).join(', ');
    return `${shown} y ${titles.length - MAX_NAMED_PROFILES} más`;
  }
  if (titles.length <= 1) return titles.join('');
  return `${titles.slice(0, -1).join(', ')} y ${titles[titles.length - 1]}`;
}

const PROFILES = { one: 'perfil curado', other: 'perfiles curados' };

/**
 * Las líneas del bloque de impacto (D3). Sin depender del género del ítem: cada tipo trae su
 * demostrativo. La línea de los tags va siempre; la de huérfanas, solo si hay alguna referencia.
 */
export function describeDeleteImpact(impact: DeleteImpact, kind: DeleteImpactKind): string[] {
  const noun = NOUN[kind];
  const lines: string[] = [];
  const hasReferences =
    impact.including.length > 0 || impact.excluding.length > 0 || impact.archived > 0;

  if (impact.including.length > 0) {
    const count = impact.including.length;
    const verb = count === 1 ? 'incluye' : 'incluyen';
    const tail = kind === 'skill-category' ? 'Dejarán de verse ahí.' : 'Dejará de verse ahí.';
    lines.push(
      `${formatCount(count, PROFILES)} ${verb} ${noun} a mano: ${nameProfiles(impact.including)}. ${tail}`,
    );
  }
  if (impact.excluding.length > 0) {
    const count = impact.excluding.length;
    const verb = count === 1 ? 'excluye' : 'excluyen';
    const tail = count === 1 ? 'No cambia lo que muestra.' : 'No cambia lo que muestran.';
    lines.push(
      `${formatCount(count, PROFILES)} ${verb} ${noun}: ${nameProfiles(impact.excluding)}. ${tail}`,
    );
  }
  if (impact.including.length === 0 && impact.excluding.length === 0) {
    lines.push(`Ningún perfil curado elige ${noun} a mano.`);
  }
  if (impact.archived > 0) {
    const verb = impact.archived === 1 ? 'lo referencia' : 'lo referencian';
    lines.push(
      `Además ${verb} ${formatCount(impact.archived, { one: 'perfil archivado', other: 'perfiles archivados' })}.`,
    );
  }
  if (hasReferences) {
    lines.push(
      'Esas referencias quedan huérfanas: Revisión las marca y el constructor ofrece quitarlas.',
    );
  }
  lines.push('También deja de verse donde entraba por sus tags.');
  return lines;
}
