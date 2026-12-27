import { AA_TEXT, contrastRatio } from '@/themes/contrast';
import type { ThemeTokens } from '@/themes/tokens';
import type { StatusTone } from '../shared/StatusBadge';

/** Color editable que lleva una insignia de contraste (D8 de `restyle-admin-shell-and-components`). */
export type HintedColor = 'text' | 'textMuted' | 'accent' | 'accent2' | 'border';

export interface ContrastHint {
  /** «AA», «Bajo», «Se ajusta en texto» o «Decorativo». */
  label: string;
  tone: StatusTone;
  /** `ok` con check, `warn` con advertencia, `info` con información. */
  kind: 'ok' | 'warn' | 'info';
  /** La razón: el contraste medido y contra qué. */
  detail: string;
}

type Surface = { key: keyof ThemeTokens['colors']; name: string };

const SURFACES: Readonly<Record<keyof ThemeTokens['colors'], string>> = {
  bg: 'Fondo',
  bgSoft: 'Fondo suave',
  card: 'Tarjeta',
  border: 'Borde',
  text: 'Texto',
  textMuted: 'Texto tenue',
  accent: 'Acento',
  accent2: 'Acento 2',
};

/** Parejas críticas de cada color: contra qué se mide su contraste. */
const PAIRS: Readonly<Record<HintedColor, readonly Surface[]>> = {
  text: [
    { key: 'bg', name: SURFACES.bg },
    { key: 'card', name: SURFACES.card },
  ],
  textMuted: [
    { key: 'bg', name: SURFACES.bg },
    { key: 'card', name: SURFACES.card },
  ],
  accent: [
    { key: 'bg', name: SURFACES.bg },
    { key: 'bgSoft', name: SURFACES.bgSoft },
    { key: 'card', name: SURFACES.card },
  ],
  accent2: [
    { key: 'bg', name: SURFACES.bg },
    { key: 'bgSoft', name: SURFACES.bgSoft },
    { key: 'card', name: SURFACES.card },
  ],
  border: [{ key: 'bg', name: SURFACES.bg }],
};

/** `4,5:1` con una decimal y coma. */
function formatRatio(ratio: number): string {
  return `${ratio.toFixed(1).replace('.', ',')}:1`;
}

/** El peor contraste del color contra sus parejas y el nombre de la pareja que lo causa. */
function worstPair(
  tokens: ThemeTokens,
  color: HintedColor,
): { ratio: number; against: string } | null {
  let worst: { ratio: number; against: string } | null = null;
  for (const surface of PAIRS[color]) {
    const ratio = contrastRatio(tokens.colors[color], tokens.colors[surface.key]);
    if (Number.isNaN(ratio)) return null;
    if (worst === null || ratio < worst.ratio) worst = { ratio, against: surface.name };
  }
  return worst;
}

/**
 * Veredicto de contraste de un color del borrador, sin ir a la red. Texto y Texto tenue piden 4,5:1;
 * los acentos solo informan (el sitio usa su derivado `*-ink` en texto); el borde es decorativo
 * porque los campos usan un borde más fuerte. Devuelve `null` si algún color no es un hex válido.
 */
export function contrastHint(tokens: ThemeTokens, color: HintedColor): ContrastHint | null {
  const worst = worstPair(tokens, color);
  if (!worst) return null;
  const measured = `${formatRatio(worst.ratio)} contra ${worst.against}`;
  if (color === 'border') {
    return {
      label: 'Decorativo',
      tone: 'muted',
      kind: 'info',
      detail: `${measured}. Los campos usan un borde más fuerte.`,
    };
  }
  if (color === 'accent' || color === 'accent2') {
    return worst.ratio >= AA_TEXT
      ? { label: 'AA', tone: 'success', kind: 'ok', detail: `${measured}.` }
      : {
          label: 'Se ajusta en texto',
          tone: 'muted',
          kind: 'info',
          detail: `${measured}. Sobre ese fondo el texto usa un tono ajustado del color.`,
        };
  }
  return worst.ratio >= AA_TEXT
    ? { label: 'AA', tone: 'success', kind: 'ok', detail: `${measured}.` }
    : {
        label: 'Bajo',
        tone: 'danger',
        kind: 'warn',
        detail: `${measured}; el mínimo es 4,5:1. Se puede guardar, pero cuesta leerlo.`,
      };
}
