/** Un grupo de experiencias consecutivas que empiezan el mismo mes (D9). */
export interface TiedExperienceGroup {
  /** `startDate` compartido, tal como lo guarda la API (`AAAA-MM`). */
  startDate: string;
  /** Posiciones inclusivas del grupo dentro de la lista recibida. */
  from: number;
  to: number;
}

/**
 * Los grupos de dos o más experiencias consecutivas con el mismo `startDate`. El orden público
 * es cronológico (`startDate` desc) y `order` solo desempata dentro de un grupo: solo ahí mover
 * una fila cambia lo que se ve en el portafolio. Espera la lista en el orden canónico del panel.
 */
export function groupTiedExperiences(
  experiences: readonly { startDate: string }[],
): TiedExperienceGroup[] {
  const groups: TiedExperienceGroup[] = [];
  let from = 0;
  for (let index = 1; index <= experiences.length; index += 1) {
    const sameAsPrevious =
      index < experiences.length && experiences[index]!.startDate === experiences[from]!.startDate;
    if (sameAsPrevious) continue;
    if (index - from >= 2) {
      groups.push({ startDate: experiences[from]!.startDate, from, to: index - 1 });
    }
    from = index;
  }
  return groups;
}
