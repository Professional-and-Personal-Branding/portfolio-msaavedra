import { useEffect, useMemo, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { tokensToCssVars } from './css-vars';
import { ensureFontLoaded } from './fonts';
import { findPreset } from './presets';
import { parseThemeTokens, type ThemeTokens } from './tokens';
import { usePrefersReducedMotion } from './use-prefers-reduced-motion';

import { ThemeContext, type ThemeContextValue } from './theme-context';

export interface ThemeProviderProps {
  /** `theme.tokens` del perfil curado (JSON de la API, puede ser parcial o null). */
  profileTokens?: unknown;
  /** Slug del preset elegido (`?theme=`); un slug desconocido se ignora. */
  presetSlug?: string | null;
  /**
   * Tokens completos que se aplican tal cual, con prioridad sobre `presetSlug` y `profileTokens`
   * (el panel pasa `ADMIN_THEMES`, que no son presets públicos).
   */
  tokens?: ThemeTokens;
  /** Valor de `data-theme` cuando se pasan `tokens` (por ejemplo `admin-dark`). */
  name?: string;
  className?: string;
  /**
   * Fija también `color-scheme` en `<html>` según el modo del tema (barra de desplazamiento y
   * lienzo fuera del contenedor) y lo restaura al desmontar. Solo el provider raíz de una
   * página lo pide; los previews del constructor no tocan el documento.
   */
  documentColorScheme?: boolean;
  children: ReactNode;
}

/**
 * Convierte tokens en CSS variables sobre el contenedor raíz (no sobre
 * `document.documentElement`, para que varios previews convivan en Fase 5).
 * Precedencia: `tokens` explícitos > preset elegido > tema del perfil > `modern-dark`.
 */
export function ThemeProvider({
  profileTokens,
  presetSlug,
  tokens: explicitTokens,
  name,
  className,
  documentColorScheme = false,
  children,
}: ThemeProviderProps) {
  const reducedMotion = usePrefersReducedMotion();

  const { tokens, preset, source } = useMemo(() => {
    if (explicitTokens) {
      return { tokens: explicitTokens, preset: null, source: 'explicit' as const };
    }
    const chosen = findPreset(presetSlug) ?? null;
    if (chosen) return { tokens: chosen.tokens, preset: chosen, source: 'preset' as const };
    const hasProfileTokens = profileTokens !== null && profileTokens !== undefined;
    return {
      tokens: parseThemeTokens(profileTokens),
      preset: null,
      source: hasProfileTokens ? ('profile' as const) : ('default' as const),
    };
  }, [explicitTokens, presetSlug, profileTokens]);

  const cssVars = useMemo(() => tokensToCssVars(tokens), [tokens]);

  useEffect(() => {
    ensureFontLoaded(tokens.typography.fontSans);
    ensureFontLoaded(tokens.typography.fontHeading);
  }, [tokens.typography.fontSans, tokens.typography.fontHeading]);

  useEffect(() => {
    if (!documentColorScheme) return;
    const root = document.documentElement;
    const previous = root.style.colorScheme;
    root.style.colorScheme = tokens.mode;
    return () => {
      root.style.colorScheme = previous;
    };
  }, [documentColorScheme, tokens.mode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      tokens,
      preset,
      source,
      animationsEnabled: tokens.effects.animations && !reducedMotion,
    }),
    [tokens, preset, source, reducedMotion],
  );

  const style: CSSProperties = { ...cssVars, colorScheme: tokens.mode };

  return (
    <ThemeContext.Provider value={value}>
      <div
        data-theme={name ?? preset?.slug ?? source}
        data-mode={tokens.mode}
        className={cn(
          'min-h-screen bg-bg font-sans text-text print:min-h-0 print:bg-transparent',
          tokens.mode === 'dark' && 'dark',
          className,
        )}
        style={style}
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}
