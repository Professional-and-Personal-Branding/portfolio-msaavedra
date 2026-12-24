import { useMemo } from 'react';
import type { Locale } from '@/shared/i18n/locale';
import type { CuratedProfile } from '@/shared/types/portfolio';
import { PrintableSheet } from '@/features/curated-view/print/PrintableSheet';
import {
  buildPrintSheet,
  estimatePrintLines,
  PRINT_CAPACITY_LINES,
} from '@/features/curated-view/print/print-sheet';
import { fitScale, mmToPx, paperGeometry, PAGE_MARGIN_MM, type PaperSize } from './preview-modes';
import { useElementSize } from './use-element-size';

export const PRINT_NOTICE_OVER =
  'Puede ocupar más de una hoja. Es un cálculo aproximado: el PDF real puede variar.';
export const PRINT_NOTICE_FITS = 'Entra en una hoja según un cálculo aproximado.';
export const PAGE_END_LABEL = 'Fin de la página 1';

interface PrintPreviewProps {
  data: CuratedProfile;
  locale: Locale;
  paper: PaperSize;
}

/**
 * Modo Impresión (D8 de `add-builder-action-bar-and-preview-modes`): la hoja de `PrintableSheet`
 * del preview sobre una página A4 o Carta con los márgenes de `@page`, la marca del final de la
 * primera página y un aviso orientativo con el estimado de `estimatePrintLines`. No imprime ni
 * pide nada; `npm run print:check` sigue siendo la fuente de verdad del PDF. Va dentro del
 * `ThemeProvider` del preview (la hoja toma de ahí la tipografía y la paleta de papel).
 */
export function PrintPreview({ data, locale, paper }: PrintPreviewProps) {
  const geometry = paperGeometry(paper);
  const origin = globalThis.location?.origin ?? '';
  const exceeds = useMemo(
    () => estimatePrintLines(buildPrintSheet(data, locale, origin).blocks) > PRINT_CAPACITY_LINES,
    [data, locale, origin],
  );

  const [wrapRef, available] = useElementSize<HTMLDivElement>();
  const [pageRef, page] = useElementSize<HTMLDivElement>();
  const pageWidthPx = mmToPx(geometry.widthMm);
  const scale = fitScale(available.width, pageWidthPx);

  return (
    <div className="flex flex-col gap-3 bg-bg-soft p-3">
      <p
        role="status"
        className="rounded-theme-sm border border-border bg-card px-3 py-2 text-xs text-text-muted"
      >
        {exceeds ? PRINT_NOTICE_OVER : PRINT_NOTICE_FITS}
      </p>

      <div ref={wrapRef} className="w-full overflow-hidden">
        <div
          style={{
            width: pageWidthPx * scale,
            height: (page.height || mmToPx(geometry.heightMm)) * scale,
          }}
        >
          <div
            ref={pageRef}
            data-testid="print-page"
            data-paper={paper}
            className="relative box-border bg-white shadow-md ring-1 ring-black/10"
            style={{
              width: `${geometry.widthMm}mm`,
              minHeight: `${geometry.heightMm}mm`,
              padding: `${PAGE_MARGIN_MM}mm`,
              transform: scale < 1 ? `scale(${scale})` : undefined,
              transformOrigin: 'top left',
            }}
          >
            <div
              data-testid="print-usable-area"
              className="relative"
              style={{
                width: `${geometry.usableWidthMm}mm`,
                minHeight: `${geometry.usableHeightMm}mm`,
              }}
            >
              <PrintableSheet data={data} locale={locale} presentation="screen" />
              <div
                data-testid="page-end-mark"
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-neutral-500"
                style={{ top: `${geometry.usableHeightMm}mm` }}
              >
                <span className="ml-auto block w-fit bg-white px-1 text-[10px] text-neutral-600">
                  {PAGE_END_LABEL}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
