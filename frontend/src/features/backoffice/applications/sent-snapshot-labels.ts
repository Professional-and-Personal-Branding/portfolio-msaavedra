import type { SentResumeSection } from '../shared/admin-types';

/** Nombres de las secciones del diálogo «Versión enviada», en el lenguaje del panel. */
export const SECTION_LABELS: Record<SentResumeSection, string> = {
  basics: 'Encabezado',
  work: 'Experiencia',
  education: 'Educación',
  certificates: 'Certificaciones',
  skills: 'Skills',
  languages: 'Idiomas',
  projects: 'Proyectos',
};

/** Nombres de los campos del documento JSON Resume que el owner reconoce. */
const FIELD_LABELS: Record<string, string> = {
  name: 'nombre',
  label: 'titular',
  summary: 'resumen',
  highlights: 'logros',
  keywords: 'tecnologías',
  email: 'correo',
  phone: 'teléfono',
  url: 'enlace',
  location: 'ubicación',
  profiles: 'perfiles',
  position: 'puesto',
  startDate: 'fecha de inicio',
  endDate: 'fecha de fin',
  institution: 'institución',
  area: 'área',
  issuer: 'emisor',
  language: 'idioma',
  fluency: 'nivel',
  description: 'descripción',
  roles: 'roles',
  type: 'tipo',
};

/** Campo → su nombre en el panel; uno que no está en la tabla se muestra con su nombre crudo. */
export function fieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? field;
}

export const LOCALE_LABELS = { es: 'Español', en: 'English' } as const;

/** `<slug>.<idioma>.enviado-AAAA-MM-DD.resume.json`, con el día UTC de la captura. */
export function sentSnapshotFileName(slug: string, locale: string, takenAt: string): string {
  return `${slug}.${locale}.enviado-${takenAt.slice(0, 10)}.resume.json`;
}

/** Textos fijos del diálogo, de la nota y del aviso: los cita el manual y `manual:check` los busca acá. */
export const SENT_SNAPSHOT_MESSAGES = {
  unchanged: 'No cambió nada desde que lo enviaste.',
  profileGone: 'El perfil ya no existe: solo se puede ver lo enviado.',
  loadFailed: 'No se pudo cargar la versión enviada. Intentá de nuevo.',
  noProfile: 'Sin perfil vinculado no se guarda la versión enviada.',
  willSave: 'Guardamos una copia del perfil tal como está ahora, para comparar después.',
  missing: 'Sin versión enviada: la postulación no tenía un perfil vinculado al pasar a Postulada.',
} as const;

export function keptMessage(date: string): string {
  return `Se conserva la versión enviada el ${date}.`;
}

export function purgedMessage(date: string): string {
  return `La versión enviada se purgó el ${date}, 180 días después de cerrar la postulación.`;
}
