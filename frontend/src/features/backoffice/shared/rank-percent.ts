/** Ancho proporcional de la barra; mínimo visible (4 %) si hay valor, 0 si no. */
export function rankPercent(value: number, max: number): number {
  return value > 0 && max > 0 ? Math.max(4, (value / max) * 100) : 0;
}
