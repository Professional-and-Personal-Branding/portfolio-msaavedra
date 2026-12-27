import type { QueryClient } from '@tanstack/react-query';

/** Clave de la revisión del CV; la salud de los perfiles cuelga de ella (D12 de `add-curated-profile-health`). */
export const CONSISTENCY_KEY = ['admin', 'consistency'] as const;

/**
 * Segmentos (`key[1]`) de las fuentes de contenido: lo que la revisión y la salud leen. Las
 * postulaciones, la analítica, las integraciones y la IA no alteran ningún hallazgo.
 */
const CONTENT_SOURCES: ReadonlySet<string> = new Set([
  'experiences',
  'skill-categories',
  'curated-profiles',
  'profile',
  'languages',
  'education',
  'certifications',
  'projects',
  'featured-repositories',
  'social-links',
  'share-links',
  'job-postings', // una vacante crea perfiles curados
]);

/** ¿La clave es la de una fuente de contenido del panel? */
export function isContentKey(key: readonly unknown[]): boolean {
  return key[0] === 'admin' && typeof key[1] === 'string' && CONTENT_SOURCES.has(key[1]);
}

/**
 * Helper único con el que todas las escrituras del panel invalidan su lista. Si la clave es una
 * fuente de contenido, invalida también la revisión y la salud de los perfiles (D12 de
 * `add-curated-profile-health`): así el contador de Revisión y el semáforo no quedan viejos y
 * ninguna mutación tiene que acordarse. `invalidateQueries` solo vuelve a pedir las consultas
 * activas (la insignia siempre; la salud, si Perfiles o la ficha están montadas).
 */
export function invalidate(client: QueryClient, key: readonly unknown[]): void {
  void client.invalidateQueries({ queryKey: key });
  if (isContentKey(key)) void client.invalidateQueries({ queryKey: CONSISTENCY_KEY });
}
