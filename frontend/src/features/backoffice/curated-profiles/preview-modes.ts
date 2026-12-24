/** Modos de la vista previa del constructor, papeles y medidas (D6 a D8 de `add-builder-action-bar-and-preview-modes`). */

/** `?vista=`: por defecto `escritorio`. */
export const PREVIEW_MODES = ['escritorio', 'movil', 'impresion'] as const;
export type PreviewMode = (typeof PREVIEW_MODES)[number];

/** `?papel=`: por defecto `a4`. */
export const PAPER_SIZES = ['a4', 'carta'] as const;
export type PaperSize = (typeof PAPER_SIZES)[number];

export const MODE_LABELS: Record<PreviewMode, string> = {
  escritorio: 'Escritorio',
  movil: 'Móvil',
  impresion: 'Impresión',
};

export const PAPER_LABELS: Record<PaperSize, string> = { a4: 'A4', carta: 'Carta' };

/** Ancho de diseño del marco móvil (px): lo que ve un teléfono de 375 CSS px. */
export const MOBILE_WIDTH_PX = 375;
/** Alto de diseño del marco móvil (px). */
export const MOBILE_HEIGHT_PX = 812;

/** Márgenes de `@page` de la hoja pública (mm). */
export const PAGE_MARGIN_MM = 12;

/** Milímetros CSS por pulgada y píxeles CSS por pulgada: 96 ppp. */
const MM_PER_INCH = 25.4;
const PX_PER_INCH = 96;

export interface PaperGeometry {
  widthMm: number;
  heightMm: number;
  /** Área útil (la página menos los márgenes). */
  usableWidthMm: number;
  usableHeightMm: number;
}

const PAGE_MM: Record<PaperSize, { widthMm: number; heightMm: number }> = {
  a4: { widthMm: 210, heightMm: 297 },
  carta: { widthMm: 215.9, heightMm: 279.4 },
};

/** Redondea a décimas de milímetro para no arrastrar ruido de punto flotante (279,4 − 24). */
const tenth = (value: number) => Math.round(value * 10) / 10;

export function paperGeometry(paper: PaperSize): PaperGeometry {
  const { widthMm, heightMm } = PAGE_MM[paper];
  return {
    widthMm,
    heightMm,
    usableWidthMm: tenth(widthMm - 2 * PAGE_MARGIN_MM),
    usableHeightMm: tenth(heightMm - 2 * PAGE_MARGIN_MM),
  };
}

/** Milímetros CSS a píxeles CSS (96 ppp). */
export function mmToPx(mm: number): number {
  return (mm * PX_PER_INCH) / MM_PER_INCH;
}

/**
 * Escala para que un marco de ancho de diseño `design` entre en `available` píxeles: nunca
 * agranda (máximo 1). Sin una medida válida (0, negativa o no finita) no escala.
 */
export function fitScale(available: number, design: number): number {
  if (!Number.isFinite(available) || !Number.isFinite(design) || available <= 0 || design <= 0) {
    return 1;
  }
  return Math.min(1, available / design);
}
