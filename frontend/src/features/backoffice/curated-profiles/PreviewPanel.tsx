import { RefreshCw } from 'lucide-react';
import { useId, useMemo } from 'react';
import { Skeleton } from '@/shared/components/ui/skeleton';
import type { Locale } from '@/shared/i18n/locale';
import { formatCount } from '@/shared/i18n/plural';
import type { CuratedProfile } from '@/shared/types/portfolio';
import { ProfileLayout } from '@/themes/layouts/ProfileLayout';
import { renderableSections } from '@/themes/layouts/sections';
import { ThemeProvider } from '@/themes/theme-provider';
import type { ThemeTokens } from '@/themes/tokens';
import { PreviewLocaleTabs } from '../shared/PreviewLocaleTabs';
import { previewTabId } from '../shared/preview-tab-id';
import { SegmentedControl } from '../shared/SegmentedControl';
import { PreviewFrame } from './PreviewFrame';
import { PrintPreview } from './PrintPreview';
import {
  MODE_LABELS,
  PAPER_LABELS,
  PAPER_SIZES,
  PREVIEW_MODES,
  type PaperSize,
  type PreviewMode,
} from './preview-modes';

interface PreviewPanelProps {
  data: CuratedProfile | undefined;
  tokens: ThemeTokens;
  layout: string;
  isFetching: boolean;
  error: Error | null;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  /** Modo de la vista previa (`?vista=`): estado de vista, no del borrador. */
  mode: PreviewMode;
  onModeChange: (mode: PreviewMode) => void;
  /** Papel del modo Impresión (`?papel=`). */
  paper: PaperSize;
  onPaperChange: (paper: PaperSize) => void;
}

const MODE_OPTIONS = PREVIEW_MODES.map((value) => ({ value, label: MODE_LABELS[value] }));
const PAPER_OPTIONS = PAPER_SIZES.map((value) => ({ value, label: PAPER_LABELS[value] }));

/**
 * En Móvil e Impresión el lienzo desplaza contenido sin controles propios (el `iframe` o la hoja):
 * axe exige que una región desplazable sea alcanzable con el teclado (`scrollable-region-focusable`).
 */
const SCROLLABLE_CANVAS = {
  tabIndex: 0,
  role: 'region',
  'aria-label': 'Vista previa desplazable',
} as const;

/** Lienzo con desplazamiento propio; desde `xl` el panel es fijo y el alto sale de la ventana (D5). */
const CANVAS_CLASS =
  'max-h-[70vh] overflow-y-auto overflow-x-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring xl:max-h-[calc(100vh-var(--admin-action-bar-h)-12rem)]';

/**
 * Preview del borrador con los mismos componentes que la vista pública
 * (spec `curated-profile-builder`). El tema se aplica en el cliente, así que
 * cambiar un color no vuelve a pedir los datos.
 */
export function PreviewPanel({
  data,
  tokens,
  layout,
  isFetching,
  error,
  locale,
  onLocaleChange,
  mode,
  onModeChange,
  paper,
  onPaperChange,
}: PreviewPanelProps) {
  const panelId = useId();
  // Dentro del marco móvil `inView` no dispara (observa contra la ventana del panel) y las
  // secciones quedarían ocultas: sin animaciones de entrada (D7 y Riesgos de `design.md`).
  // No toca el borrador: solo el árbol del marco.
  const frameTokens = useMemo(
    () => ({ ...tokens, effects: { ...tokens.effects, animations: false } }),
    [tokens],
  );
  return (
    <section aria-label="Vista previa" className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Vista previa</h2>
        {isFetching && (
          <span className="flex items-center gap-1 text-xs text-text-dim" role="status">
            <RefreshCw className="size-3 animate-spin" aria-hidden />
            actualizando
          </span>
        )}
        <PreviewLocaleTabs locale={locale} onLocaleChange={onLocaleChange} panelId={panelId} />
        {data && (
          <p className="ml-auto text-xs text-text-dim" data-testid="preview-counts">
            {formatCount(data.experiences.length, { one: 'experiencia', other: 'experiencias' })} ·{' '}
            {formatCount(data.skillCategories.length, { one: 'categoría', other: 'categorías' })} ·{' '}
            {formatCount(data.projects.length, { one: 'proyecto', other: 'proyectos' })}
          </p>
        )}
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SegmentedControl
          legend="Modo"
          showLegend
          options={MODE_OPTIONS}
          value={mode}
          onChange={onModeChange}
        />
        {mode === 'impresion' && (
          <SegmentedControl
            legend="Papel"
            showLegend
            options={PAPER_OPTIONS}
            value={paper}
            onChange={onPaperChange}
          />
        )}
      </div>

      {error && (
        <p role="alert" className="surface px-4 py-3 text-sm text-danger-ink">
          No se pudo generar la vista previa: {error.message}
        </p>
      )}

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={previewTabId(panelId, locale)}
        className="overflow-hidden rounded-theme border border-border"
      >
        {data ? (
          mode === 'impresion' ? (
            <ThemeProvider profileTokens={tokens} className="min-h-0">
              <div
                data-testid="preview-canvas"
                data-mode={mode}
                className={CANVAS_CLASS}
                {...SCROLLABLE_CANVAS}
              >
                <PrintPreview data={data} locale={locale} paper={paper} />
              </div>
            </ThemeProvider>
          ) : mode === 'movil' ? (
            <div
              data-testid="preview-canvas"
              data-mode={mode}
              className={CANVAS_CLASS}
              {...SCROLLABLE_CANVAS}
            >
              <PreviewFrame locale={locale}>
                <ThemeProvider profileTokens={frameTokens}>
                  <ProfileLayout
                    name={layout}
                    data={data}
                    sections={renderableSections(data.sections)}
                  />
                </ThemeProvider>
              </PreviewFrame>
            </div>
          ) : (
            <ThemeProvider profileTokens={tokens} className="min-h-0">
              <div data-testid="preview-canvas" data-mode={mode} className={CANVAS_CLASS}>
                <ProfileLayout
                  name={layout}
                  data={data}
                  sections={renderableSections(data.sections)}
                />
              </div>
            </ThemeProvider>
          )
        ) : (
          <div className="flex flex-col gap-3 p-6">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
      </div>
    </section>
  );
}
