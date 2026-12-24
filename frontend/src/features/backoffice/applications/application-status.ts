import {
  CheckCircle2,
  Circle,
  Gift,
  MessagesSquare,
  Send,
  Undo2,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { StatusTone } from '../shared/StatusBadge';
import type { Application, ApplicationStatus } from '../shared/admin-types';
import { matchesQuery } from '../shared/text-match';

/** Los siete estados en el orden del camino principal y sus salidas (D4 de `add-application-tracking`). */
export const APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'DRAFT',
  'APPLIED',
  'INTERVIEWING',
  'OFFER',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
];

/** Etiquetas del panel; son las mismas del CSV (`to-application-csv.ts` del backend). */
export const STATUS_LABELS: Readonly<Record<ApplicationStatus, string>> = {
  DRAFT: 'Por postular',
  APPLIED: 'Postulada',
  INTERVIEWING: 'En entrevistas',
  OFFER: 'Oferta',
  ACCEPTED: 'Aceptada',
  REJECTED: 'Rechazada',
  WITHDRAWN: 'Retirada',
};

/** Procesos en curso; el resto son cerradas. Lo mismo que cuenta `active` del resumen. */
export const ACTIVE_STATUSES: readonly ApplicationStatus[] = [
  'DRAFT',
  'APPLIED',
  'INTERVIEWING',
  'OFFER',
];

/** Ícono y tono de la insignia de cada estado (D3 de `add-admin-ui-kit`): el significado va en el texto. */
export const STATUS_BADGE: Readonly<
  Record<ApplicationStatus, { icon: LucideIcon; tone: StatusTone }>
> = {
  DRAFT: { icon: Circle, tone: 'muted' },
  APPLIED: { icon: Send, tone: 'brand' },
  INTERVIEWING: { icon: MessagesSquare, tone: 'brand-2' },
  OFFER: { icon: Gift, tone: 'success' },
  ACCEPTED: { icon: CheckCircle2, tone: 'success' },
  REJECTED: { icon: XCircle, tone: 'danger' },
  WITHDRAWN: { icon: Undo2, tone: 'muted' },
};

/** Filtro de la lista; vive en la URL como `?estado=` (D11). */
export type StatusFilter = 'activas' | 'todas' | Lowercase<ApplicationStatus>;

export const DEFAULT_FILTER: StatusFilter = 'activas';

export const FILTER_OPTIONS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'activas', label: 'Activas' },
  { value: 'todas', label: 'Todas' },
  ...APPLICATION_STATUSES.map((status) => ({
    value: status.toLowerCase() as Lowercase<ApplicationStatus>,
    label: STATUS_LABELS[status],
  })),
];

/** Valor de `?estado=` → filtro; lo desconocido o ausente vuelve a `Activas`. */
export function parseFilter(raw: string | null): StatusFilter {
  return FILTER_OPTIONS.find((option) => option.value === raw)?.value ?? DEFAULT_FILTER;
}

/** Valores de `?estado=` en el orden de las opciones; lista blanca de `useViewParam`. */
export const FILTER_VALUES: readonly StatusFilter[] = FILTER_OPTIONS.map((option) => option.value);

/** Búsqueda de `?q=` (D7 de `add-admin-list-toolbar`): empresa o puesto, sobre lo que devolvió la API. */
export function matchesApplication(application: Application, query: string): boolean {
  return matchesQuery(query, [application.company, application.role]);
}

/** Estados a pedir al servidor; `undefined` es «todas» (sin parámetro `status`). */
export function filterStatuses(filter: StatusFilter): ApplicationStatus[] | undefined {
  if (filter === 'todas') return undefined;
  if (filter === 'activas') return [...ACTIVE_STATUSES];
  return APPLICATION_STATUSES.filter((status) => status.toLowerCase() === filter);
}

/** Valor del parámetro `status` de la API (estados separados por coma). */
export function statusQuery(
  statuses: readonly ApplicationStatus[] | undefined,
): string | undefined {
  return statuses && statuses.length > 0 ? statuses.join(',') : undefined;
}

/** `AAAA-MM-DD` → `DD/MM/AAAA`, sin pasar por `Date` (no depende de la zona horaria). */
export function formatDay(day: string): string {
  const [year, month, date] = day.split('-');
  return year && month && date ? `${date}/${month}/${year}` : day;
}

/** Instante ISO → `DD/MM/AAAA` en la fecha local del navegador. */
export function formatInstant(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Fecha local de hoy como `AAAA-MM-DD`. */
export function localToday(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
