import type { Application } from '../shared/admin-types';
import { ACTIVE_STATUSES } from './application-status';

/** Filtro «Seguimiento» de la lista; vive en la URL como `?seguimiento=` (D6 de `add-application-follow-up`). */
export type FollowUpFilter = 'todas' | 'hoy' | 'estancadas';

export const DEFAULT_FOLLOW_UP: FollowUpFilter = 'todas';

export const FOLLOW_UP_OPTIONS: readonly { value: FollowUpFilter; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'hoy', label: 'Para hoy' },
  { value: 'estancadas', label: 'Estancadas' },
];

export const FOLLOW_UP_VALUES: readonly FollowUpFilter[] = FOLLOW_UP_OPTIONS.map(
  (option) => option.value,
);

const DAY_MS = 24 * 60 * 60 * 1000;

/** Medianoche UTC de un `AAAA-MM-DD`, o `NaN` si no tiene esa forma. */
function dayToUtc(day: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return Number.NaN;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Suma `days` días de calendario a un `AAAA-MM-DD`, sin pasar por la zona horaria local. */
export function addDays(day: string, days: number): string {
  return new Date(dayToUtc(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** `true` si es una fecha de calendario real con la forma `AAAA-MM-DD` (`2026-02-30` no lo es). */
export function isCalendarDay(day: string): boolean {
  const utc = dayToUtc(day);
  return !Number.isNaN(utc) && new Date(utc).toISOString().slice(0, 10) === day;
}

/** Días de calendario entre dos `AAAA-MM-DD` (positivo si `later` es posterior). */
function daysBetween(earlier: string, later: string): number {
  return Math.round((dayToUtc(later) - dayToUtc(earlier)) / DAY_MS);
}

/** Proceso en curso con una próxima acción que vence hoy o antes (D4); `today` es el día local. */
export function isDue(application: Application, today: string): boolean {
  return (
    ACTIVE_STATUSES.includes(application.status) &&
    application.nextActionAt !== null &&
    application.nextActionAt <= today
  );
}

/** Estancada y sin una próxima acción futura: agendar la pospone hasta ese día (D4). */
export function isStaleInView(application: Application, today: string): boolean {
  return (
    application.stale && (application.nextActionAt === null || application.nextActionAt <= today)
  );
}

/** ¿La abrieron (una persona) después de postular? Contra `appliedAt` a las 00:00 UTC (D5). */
export function openedAfterApplied(application: Application): boolean {
  const opened = application.shareLink?.lastOpenedAt;
  if (!application.appliedAt || !opened) return false;
  return Date.parse(opened) >= Date.parse(`${application.appliedAt}T00:00:00Z`);
}

/** «La abrieron hoy», «ayer» o «hace N días», por días de calendario locales (D5). */
export function openedLabel(lastOpenedAt: string, today: string): string {
  const openedDay = localDay(lastOpenedAt);
  const days = Math.max(0, daysBetween(openedDay, today));
  if (days === 0) return 'La abrieron hoy';
  if (days === 1) return 'La abrieron ayer';
  return `La abrieron hace ${days} días`;
}

/** Fecha local `AAAA-MM-DD` de un instante ISO. */
function localDay(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Filtra y ordena según D6: `hoy` por próxima acción (lo más vencido primero), `estancadas` por antigüedad. */
export function filterFollowUp(
  applications: readonly Application[],
  filter: FollowUpFilter,
  today: string,
): Application[] {
  if (filter === 'hoy') {
    return applications
      .filter((application) => isDue(application, today))
      .sort(
        (a, b) =>
          (a.nextActionAt ?? '').localeCompare(b.nextActionAt ?? '') ||
          a.company.localeCompare(b.company),
      );
  }
  if (filter === 'estancadas') {
    return applications
      .filter((application) => isStaleInView(application, today))
      .sort((a, b) => a.statusChangedAt.localeCompare(b.statusChangedAt));
  }
  return [...applications];
}
