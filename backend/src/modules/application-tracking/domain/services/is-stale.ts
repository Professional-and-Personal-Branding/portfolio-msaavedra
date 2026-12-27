import {
  ApplicationStatus,
  isClosedApplicationStatus,
  STALE_AFTER_DAYS,
} from '../application-status';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * ¿Un proceso activo lleva demasiado sin cambiar de estado? Tiempo transcurrido, sin zona horaria
 * (D3): verdadero desde el instante exacto del umbral. Los estados cerrados nunca se estancan.
 */
export function isStale(status: ApplicationStatus, statusChangedAt: Date, now: Date): boolean {
  if (isClosedApplicationStatus(status)) return false;
  const days = STALE_AFTER_DAYS[status as keyof typeof STALE_AFTER_DAYS];
  return now.getTime() - statusChangedAt.getTime() >= days * DAY_MS;
}
