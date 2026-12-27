export interface WeekViews {
  /** Lunes de la semana, `AAAA-MM-DD` (UTC). */
  weekStart: string;
  views: number;
}

/** Rangos de más de este tamaño (en días) se grafican por semana (D6 de `restyle-admin-shell-and-components`). */
export const WEEKLY_THRESHOLD_DAYS = 45;

/** Lunes (UTC) de la semana ISO de un `AAAA-MM-DD`, o `null` si no es una fecha válida. */
function mondayOf(day: string): string | null {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  // `getUTCDay`: 0 = domingo; desplazamiento hasta el lunes anterior (o el mismo día).
  const offset = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
}

/**
 * Suma `byDay` por semana ISO (lunes a domingo). La primera y la última pueden ser parciales: solo
 * suman los días que trae la serie. Las semanas salen en orden cronológico; un día con fecha
 * inválida se ignora.
 */
export function groupByIsoWeek(byDay: readonly { day: string; views: number }[]): WeekViews[] {
  const weeks = new Map<string, number>();
  for (const { day, views } of byDay) {
    const monday = mondayOf(day);
    if (monday === null) continue;
    weeks.set(monday, (weeks.get(monday) ?? 0) + views);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, views]) => ({ weekStart, views }));
}
