/** Minúsculas y sin marcas diacríticas: «Ñandú» coincide con «nandu». */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * Búsqueda de los listados del panel (D3 de `add-admin-list-toolbar`): recorta la búsqueda y
 * coincide por subcadena con alguno de los campos, sin distinguir mayúsculas ni tildes. Vacía o
 * de solo espacios coincide con todo; los campos nulos se ignoran.
 */
export function matchesQuery(
  query: string,
  fields: readonly (string | null | undefined)[],
): boolean {
  const needle = foldText(query.trim());
  if (needle === '') return true;
  return fields.some((field) => field != null && foldText(field).includes(needle));
}
