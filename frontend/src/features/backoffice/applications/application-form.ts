import { z } from 'zod';
import type {
  Application,
  ApplicationStatus,
  CreateApplicationBody,
  RegisterApplicationBody,
} from '../shared/admin-types';
import { ACTIVE_STATUSES } from './application-status';
import { addDays, isCalendarDay } from './follow-up';

/** Mensajes literales: los cita el manual y `manual:check` los busca en este archivo (D11). */
export const APPLICATION_MESSAGES = {
  company: 'Escribí la empresa',
  role: 'Escribí el puesto',
  companyMax: 'Usá como máximo 120 caracteres',
  roleMax: 'Usá como máximo 160 caracteres',
  notesMax: 'Usá como máximo 5000 caracteres',
  jobUrl: 'Usá una URL que empiece con http:// o https://',
  jobUrlMax: 'Usá como máximo 2048 caracteres',
  portal: 'Usá solo minúsculas, números y guiones (hasta 32)',
  appliedAtFuture: 'La fecha no puede ser futura',
  appliedAtFormat: 'Usá una fecha válida',
  nextActionFormat: 'Usá una fecha válida',
  nextActionTooFar: 'Elegí una fecha dentro del próximo año',
  transition: 'Ese cambio de estado no está permitido. Elegí uno de la lista.',
  shareLinkTaken: 'Ese enlace ya está asociado a otra postulación.',
  // Registro en un paso (change `add-application-from-job-posting`, D10 y D11).
  postingNotFound: 'No encontramos esa vacante: completá los datos a mano.',
  profileGone: 'Ese perfil ya no existe. Elegí otro.',
  postingGone: 'Esa vacante ya no existe. Registrá la postulación sin ella.',
  linkFailed: 'No se pudo crear el enlace. Intentá de nuevo.',
  copied: 'Copiamos el enlace al portapapeles.',
  copyFailed: 'No se pudo copiar: usá Copiar enlace.',
  draftNote: 'Empieza como Por postular: copiá el enlace, postulate y cambiá el estado.',
  privateProfile: 'El perfil es privado: el enlace responde 404 hasta que lo publiques.',
  archivedProfile: 'El perfil está archivado: el enlace responde 404 hasta que lo desarchives.',
} as const;

const PORTAL_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface ApplicationFormValues {
  company: string;
  role: string;
  jobUrl: string;
  portal: string;
  status: ApplicationStatus;
  /** `AAAA-MM-DD`; vacío con *Por postular*. */
  appliedAt: string;
  /** `AAAA-MM-DD`; vacío si no hay próxima acción. No aplica a los estados cerrados. */
  nextActionAt: string;
  curatedProfileId: string;
  shareLinkId: string;
  notes: string;
  /** Idioma de la versión enviada (D4); vacío = *Automático* (no viaja). Solo cuenta al pasar a *Postulada*. */
  sentLocale: '' | 'es' | 'en';
}

/**
 * Reglas del servidor (D2, D4) con los mensajes de D11. `today` es la fecha local `AAAA-MM-DD`
 * (se inyecta para poder fijar el reloj en los tests). Con *Por postular* la fecha no se mira.
 */
export function createApplicationSchema(today: string) {
  return z
    .object({
      company: z
        .string()
        .trim()
        .min(1, APPLICATION_MESSAGES.company)
        .max(120, APPLICATION_MESSAGES.companyMax),
      role: z
        .string()
        .trim()
        .min(1, APPLICATION_MESSAGES.role)
        .max(160, APPLICATION_MESSAGES.roleMax),
      jobUrl: z
        .string()
        .trim()
        .max(2048, APPLICATION_MESSAGES.jobUrlMax)
        .refine((value) => value === '' || isHttpUrl(value), APPLICATION_MESSAGES.jobUrl),
      portal: z
        .string()
        .trim()
        .refine((value) => value === '' || PORTAL_PATTERN.test(value), APPLICATION_MESSAGES.portal),
      status: z.enum([
        'DRAFT',
        'APPLIED',
        'INTERVIEWING',
        'OFFER',
        'ACCEPTED',
        'REJECTED',
        'WITHDRAWN',
      ]),
      appliedAt: z.string(),
      nextActionAt: z.string(),
      curatedProfileId: z.string(),
      shareLinkId: z.string(),
      notes: z.string().trim().max(5000, APPLICATION_MESSAGES.notesMax),
      sentLocale: z.enum(['', 'es', 'en']),
    })
    .superRefine((values, context) => {
      // La próxima acción solo existe en procesos activos (D2): con uno cerrado no se mira.
      if (ACTIVE_STATUSES.includes(values.status) && values.nextActionAt !== '') {
        if (!isCalendarDay(values.nextActionAt)) {
          context.addIssue({
            code: 'custom',
            path: ['nextActionAt'],
            message: APPLICATION_MESSAGES.nextActionFormat,
          });
        } else if (values.nextActionAt > addDays(today, 365)) {
          context.addIssue({
            code: 'custom',
            path: ['nextActionAt'],
            message: APPLICATION_MESSAGES.nextActionTooFar,
          });
        }
      }
      if (values.status === 'DRAFT' || values.appliedAt === '') return;
      if (!DAY_PATTERN.test(values.appliedAt) || Number.isNaN(Date.parse(values.appliedAt))) {
        context.addIssue({
          code: 'custom',
          path: ['appliedAt'],
          message: APPLICATION_MESSAGES.appliedAtFormat,
        });
      } else if (values.appliedAt > today) {
        context.addIssue({
          code: 'custom',
          path: ['appliedAt'],
          message: APPLICATION_MESSAGES.appliedAtFuture,
        });
      }
    });
}

export const EMPTY_APPLICATION: ApplicationFormValues = {
  company: '',
  role: '',
  jobUrl: '',
  portal: '',
  status: 'DRAFT',
  appliedAt: '',
  nextActionAt: '',
  curatedProfileId: '',
  shareLinkId: '',
  notes: '',
  sentLocale: '',
};

export function toApplicationValues(application: Application): ApplicationFormValues {
  return {
    company: application.company,
    role: application.role,
    jobUrl: application.jobUrl ?? '',
    portal: application.portal ?? '',
    status: application.status,
    appliedAt: application.appliedAt ?? '',
    nextActionAt: application.nextActionAt ?? '',
    curatedProfileId: application.curatedProfileId ?? '',
    shareLinkId: application.shareLink?.id ?? '',
    notes: application.notes ?? '',
    sentLocale: '',
  };
}

/**
 * Cuerpo para crear o editar. Lo opcional vacío viaja como `null` (en el PATCH, vaciar);
 * `sentLocale` solo viaja con *Postulada* y si se eligió uno; la fecha solo viaja fuera de *Por postular* y si hay valor: sin ella el servidor pone hoy. La
 * próxima acción viaja siempre: la fecha en un estado activo y `null` si falta o el estado es
 * cerrado (D2), así cerrar una postulación desde el diálogo no la rechaza el servidor.
 */
export function toApplicationBody(values: ApplicationFormValues): CreateApplicationBody {
  const orNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());
  const appliedAt =
    values.status !== 'DRAFT' && values.appliedAt !== '' ? values.appliedAt : undefined;
  return {
    company: values.company.trim(),
    role: values.role.trim(),
    jobUrl: orNull(values.jobUrl),
    portal: orNull(values.portal),
    notes: orNull(values.notes),
    status: values.status,
    ...(appliedAt === undefined ? {} : { appliedAt }),
    nextActionAt:
      ACTIVE_STATUSES.includes(values.status) && values.nextActionAt !== ''
        ? values.nextActionAt
        : null,
    curatedProfileId: orNull(values.curatedProfileId),
    shareLinkId: orNull(values.shareLinkId),
    // Idioma de la versión enviada: solo con *Postulada* y si se eligió uno (*Automático* no viaja).
    ...(values.status === 'APPLIED' && values.sentLocale !== ''
      ? { sentLocale: values.sentLocale }
      : {}),
  };
}

/** Opciones del registro en un paso que no salen del formulario (D4, D10). */
export interface RegistrationOptions {
  jobPostingId: string | null;
  createShareLink: boolean;
  /** UUID v4 de esta apertura del diálogo: se repite en cada intento. */
  registrationKey: string;
}

/**
 * Cuerpo del registro: los campos del alta sin estado ni fecha (nace en *Por postular*) y sin
 * enlace existente (lo emite el servidor).
 */
export function toRegisterBody(
  values: ApplicationFormValues,
  options: RegistrationOptions,
): RegisterApplicationBody {
  const orNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());
  return {
    company: values.company.trim(),
    role: values.role.trim(),
    jobUrl: orNull(values.jobUrl),
    portal: orNull(values.portal),
    notes: orNull(values.notes),
    curatedProfileId: orNull(values.curatedProfileId),
    jobPostingId: options.jobPostingId,
    createShareLink: options.createShareLink,
    registrationKey: options.registrationKey,
  };
}

/** Mensaje de un 400 o 409 del registro, o `null` si no es uno de negocio conocido. */
export function registerErrorMessage(status: number, serverMessage: string): string | null {
  if (status === 409) return APPLICATION_MESSAGES.linkFailed;
  if (status !== 400) return null;
  const text = serverMessage.toLowerCase();
  if (text.includes('vacante')) return APPLICATION_MESSAGES.postingGone;
  if (text.includes('perfil')) return APPLICATION_MESSAGES.profileGone;
  return null;
}
