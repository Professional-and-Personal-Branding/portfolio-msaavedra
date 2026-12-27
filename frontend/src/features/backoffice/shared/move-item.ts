/**
 * Mueve el elemento de `from` a `to` y devuelve una lista nueva (la de entrada no se muta). Con
 * un índice fuera de rango, o si `from` y `to` coinciden, devuelve la misma lista. Lo comparten
 * el modo mover de los listados y las secciones del constructor (`moveSection`).
 */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const inRange = (index: number) => Number.isInteger(index) && index >= 0 && index < list.length;
  if (!inRange(from) || !inRange(to) || from === to) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as T);
  return next;
}
