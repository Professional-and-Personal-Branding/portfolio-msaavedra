import { HOME_SLUG } from '../../domain/services/home-slug';

// El slug de la home vive en el dominio para que otros módulos lo lean sin tocar `application/`.
export { HOME_SLUG };

/** Ruta pública de un perfil: la home es `all`. La comparten el sitemap, el head y el JSON Resume. */
export function profilePath(slug: string): string {
  return slug === HOME_SLUG ? '/' : `/${slug}`;
}
