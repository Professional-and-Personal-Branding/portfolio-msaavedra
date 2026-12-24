import { ReorderMismatchError } from '../errors/reorder-mismatch.error';
import { fail, ok, Result } from '../result';

/**
 * Verifica que `requested` sea una permutación exacta de `current`: los mismos ids, cada uno una
 * sola vez. Si no, devuelve cuántos faltan, cuántos sobran (desconocidos) y cuántos se repiten.
 */
export function checkExactPermutation(
  current: readonly string[],
  requested: readonly string[],
): Result<void, ReorderMismatchError> {
  const currentSet = new Set(current);
  const seen = new Set<string>();
  let duplicated = 0;
  let unknown = 0;

  for (const id of requested) {
    if (seen.has(id)) {
      duplicated += 1;
      continue;
    }
    seen.add(id);
    if (!currentSet.has(id)) unknown += 1;
  }

  let missing = 0;
  for (const id of currentSet) {
    if (!seen.has(id)) missing += 1;
  }

  if (missing === 0 && unknown === 0 && duplicated === 0) return ok(undefined);
  return fail(new ReorderMismatchError({ missing, unknown, duplicated }));
}
