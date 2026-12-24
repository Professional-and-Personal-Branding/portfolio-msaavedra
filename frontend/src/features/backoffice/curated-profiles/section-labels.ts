import type { SectionId } from '@/themes/layouts/sections';

/**
 * Nombres en español de las secciones para el panel (D8 de `fix-admin-quick-frictions`). No son
 * los títulos públicos de `messages.ts`: esos son textos para el visitante («Hablemos») y faltan
 * `hero` y `stats`. Un `Record` obliga a nombrar toda sección nueva del catálogo.
 */
export const SECTION_LABELS: Record<SectionId, string> = {
  hero: 'Encabezado',
  stats: 'Estadísticas',
  experience: 'Experiencia',
  skills: 'Skills',
  projects: 'Proyectos',
  repositories: 'Repositorios',
  education: 'Educación',
  certifications: 'Certificaciones',
  presence: 'Presencia',
  contact: 'Contacto',
};
