const DAY_MS = 24 * 60 * 60 * 1000;

/** Días de la ventana de visitas de la salud: la misma que `rangeOfDays(30)` del Dashboard. */
export const HEALTH_VIEWS_WINDOW_DAYS = 30;

/**
 * Inicio de la ventana de visitas (D8 de `add-curated-profile-health`): la medianoche UTC de hace
 * `days − 1` días, de modo que la ventana son `days` días calendario UTC con hoy incluido. Con el
 * reloj en 2026-12-23 10:00 UTC y 30 días, empieza el 2026-11-24 a las 00:00 UTC. Es el mismo
 * `from` que el rango del Dashboard, y la cifra del perfil coincide con la de «Actividad».
 */
export function healthViewsWindowStart(now: Date, days: number = HEALTH_VIEWS_WINDOW_DAYS): Date {
  const startOfToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(startOfToday - (days - 1) * DAY_MS);
}
