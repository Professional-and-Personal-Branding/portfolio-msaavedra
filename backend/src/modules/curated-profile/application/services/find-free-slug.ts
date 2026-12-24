import { CuratedProfileRepository } from '../../domain/repositories/curated-profile.repository';

/** Hasta `-50`: más allá es un error, no un bucle (decisión D3 de `add-curated-profile-lifecycle`). */
export const MAX_DUPLICATE_SUFFIX = 50;

/**
 * Primer slug libre a partir de `base` (D7 de `add-intake-smart-defaults`): `base` si
 * `includeBase`, y después `-2` … `-50`. `existsBySlug` cuenta los alias, así que un slug
 * anterior de otro perfil también está ocupado. `null` si no hay ninguno libre. Lo comparten
 * duplicar (sin la base: ya es la del original) y el borrador desde una vacante (con la base).
 */
export async function findFreeSlug(
  repo: Pick<CuratedProfileRepository, 'existsBySlug'>,
  base: string,
  options: { includeBase: boolean },
): Promise<string | null> {
  if (options.includeBase && !(await repo.existsBySlug(base))) return base;
  for (let suffix = 2; suffix <= MAX_DUPLICATE_SUFFIX; suffix += 1) {
    const candidate = `${base}-${suffix}`;
    if (!(await repo.existsBySlug(candidate))) return candidate;
  }
  return null;
}
