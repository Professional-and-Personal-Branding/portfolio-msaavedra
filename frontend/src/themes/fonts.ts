/**
 * Familias de los temas alojadas en el propio sitio con `@fontsource/*` (change
 * `enforce-strict-site-csp`, D5 y D6): una hoja por familia en `./fonts/`, con un `@import` por peso.
 * Vite la junta en un CSS con hash bajo `/assets/` y, al importarla en diferido, agrega un
 * `<link rel="stylesheet">` del mismo origen (nunca un `<style>`). Nada de esto entra en el arranque.
 * `Inter` no está: se sirve desde `@font-face` de `theme.css` (D6 de `improve-mobile-performance`).
 */
const FONT_LOADERS: Readonly<Record<string, () => Promise<unknown>>> = {
  Poppins: () => import('./fonts/poppins.css'),
  'Playfair Display': () => import('./fonts/playfair-display.css'),
  'JetBrains Mono': () => import('./fonts/jetbrains-mono.css'),
  Lora: () => import('./fonts/lora.css'),
  Merriweather: () => import('./fonts/merriweather.css'),
};
const loaded = new Set<string>();

/**
 * Familias que ofrece el customizador del panel (D8 de `restyle-admin-shell-and-components`):
 * `Inter` (propia), las alojadas que `ensureFontLoaded` sabe cargar y `Georgia` (del sistema).
 * Una sola lista para que el selector y el cargador no se desalineen.
 */
export const THEME_FONT_FAMILIES: readonly string[] = [
  'Inter',
  ...Object.keys(FONT_LOADERS),
  'Georgia',
];

/**
 * Carga una vez la hoja de la familia alojada. Si la importación falla, la libera para reintentar
 * y la página sigue con el respaldo del stack.
 */
export function ensureFontLoaded(family: string): void {
  const name = family.trim();
  const load = Object.hasOwn(FONT_LOADERS, name) ? FONT_LOADERS[name] : undefined;
  if (!load || loaded.has(name) || typeof document === 'undefined') return;
  loaded.add(name);
  load().catch(() => {
    loaded.delete(name);
  });
}
