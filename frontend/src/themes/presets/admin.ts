import { DEFAULT_TOKENS, type ThemeTokens } from '../tokens';
import { modernLight } from './modern-light';

/** Variante del tema del panel (D1 de `restyle-admin-shell-and-components`). */
export type AdminThemeName = 'admin-light' | 'admin-dark';

/**
 * Temas propios del panel. Reusan las paletas de `modern-dark` y `modern-light` (los derivados AA
 * ya están probados) pero son objetos aparte: no figuran en `THEME_PRESETS`, `findPreset` ni en
 * el catálogo de la API, igual que `paper`, así el panel no cambia con los presets públicos.
 * Sin vidrio ni animaciones de entrada: el panel es una herramienta, no una vitrina.
 */
const panelEffects: ThemeTokens['effects'] = { animations: false, glassmorphism: false };
const panelLayout = { radius: '12px' } as const;

export const ADMIN_THEMES: Readonly<Record<AdminThemeName, ThemeTokens>> = {
  'admin-dark': {
    ...DEFAULT_TOKENS,
    layout: { ...DEFAULT_TOKENS.layout, ...panelLayout },
    effects: panelEffects,
  },
  'admin-light': {
    ...modernLight.tokens,
    layout: { ...modernLight.tokens.layout, ...panelLayout },
    effects: panelEffects,
  },
};
