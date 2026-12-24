import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Locale } from '@/shared/i18n/locale';
import { describeFrameDocument, ensureStandardsMode, syncStyles } from './frame-styles';
import { fitScale, MOBILE_HEIGHT_PX, MOBILE_WIDTH_PX } from './preview-modes';
import { useElementSize } from './use-element-size';

export const MOBILE_FRAME_TITLE = 'Vista previa en móvil';

interface PreviewFrameProps {
  /** Idioma del preview: es el `lang` del documento del marco. */
  locale: Locale;
  children: ReactNode;
}

/**
 * Modo Móvil (D7 de `add-builder-action-bar-and-preview-modes`): el mismo preview, con los
 * componentes públicos, dentro de un `iframe` del mismo origen **sin `src`** de 375 px de ancho, así
 * `sm:`, `md:` y `lg:` se evalúan a 375 px y no al ancho de la ventana del panel. El árbol de React
 * entra por un portal al `body` del marco, que recibe copia de las hojas de estilo del panel. No
 * carga ninguna ruta, así que no registra visitas ni lo alcanza `frame-ancestors`. Si el panel es
 * más angosto, el marco se escala sin cambiar su ancho de diseño.
 */
export function PreviewFrame({ locale, children }: PreviewFrameProps) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [wrapRef, available] = useElementSize<HTMLDivElement>();
  const scale = fitScale(available.width, MOBILE_WIDTH_PX);
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  // Algunos navegadores reemplazan el `about:blank` inicial y disparan `load`: se vuelve a leer.
  const attach = useCallback(() => {
    const doc = frameRef.current?.contentDocument;
    if (doc) ensureStandardsMode(doc);
    setBody(doc?.body ?? null);
  }, []);
  const setFrame = useCallback(
    (node: HTMLIFrameElement | null) => {
      frameRef.current = node;
      if (node) attach();
    },
    [attach],
  );

  useEffect(() => {
    if (!body) return undefined;
    return syncStyles(document, body.ownerDocument);
  }, [body]);

  useEffect(() => {
    if (body) describeFrameDocument(body.ownerDocument, MOBILE_FRAME_TITLE, locale);
  }, [body, locale]);

  return (
    <div ref={wrapRef} className="flex w-full justify-center overflow-hidden bg-bg-soft">
      <div
        style={{ width: MOBILE_WIDTH_PX * scale, height: MOBILE_HEIGHT_PX * scale }}
        data-testid="preview-frame-box"
      >
        <iframe
          ref={setFrame}
          title={MOBILE_FRAME_TITLE}
          onLoad={attach}
          className="block border-0 bg-white"
          style={{
            width: MOBILE_WIDTH_PX,
            height: MOBILE_HEIGHT_PX,
            transform: scale < 1 ? `scale(${scale})` : undefined,
            transformOrigin: 'top left',
          }}
        />
        {body && createPortal(children, body)}
      </div>
    </div>
  );
}
