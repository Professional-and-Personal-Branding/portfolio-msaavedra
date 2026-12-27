import { useEffect, type FC } from 'react';

/**
 * Reemplazo de `react-style-singleton` (D2 de `enforce-strict-site-csp`), conectado por un alias de Vite
 * (`vite.config.ts`). El paquete original crea un `<style>` en el `head` para el bloqueo de desplazamiento
 * de Radix (`react-remove-scroll` y `react-remove-scroll-bar`), y una CSP sin `'unsafe-inline'` lo bloquea.
 * Acá las mismas reglas van en una `CSSStyleSheet` construida y sumada a `document.adoptedStyleSheets`, que
 * la CSP no restringe. Misma API pública y mismo conteo de instancias: la hoja se agrega con la primera y
 * se quita con la última. Sin `adoptedStyleSheets` (jsdom, navegadores viejos) no hace nada: el diálogo abre
 * sin bloquear el desplazamiento del fondo y no se rompe nada más.
 */

function supportsAdoptedSheets(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof CSSStyleSheet !== 'undefined' &&
    'adoptedStyleSheets' in document
  );
}

export const stylesheetSingleton = (): { add: (style: string) => void; remove: () => void } => {
  let counter = 0;
  let sheet: CSSStyleSheet | null = null;
  return {
    add(style: string) {
      if (counter === 0 && supportsAdoptedSheets()) {
        sheet = new CSSStyleSheet();
        sheet.replaceSync(style);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      }
      counter++;
    },
    remove() {
      counter--;
      if (counter === 0 && sheet) {
        const current = sheet;
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
          (item) => item !== current,
        );
        sheet = null;
      }
    },
  };
};

type StyleSingletonHook = (styles: string, isDynamic?: boolean) => void;

export const styleHookSingleton = (): StyleSingletonHook => {
  const sheet = stylesheetSingleton();
  return (styles, isDynamic) => {
    useEffect(() => {
      sheet.add(styles);
      return () => sheet.remove();
      // Igual que el original: solo se reaplica cuando el estilo es dinámico y cambia.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [styles && isDynamic]);
  };
};

interface SheetProps {
  styles: string;
  dynamic?: boolean;
}

export const styleSingleton = (): FC<SheetProps> => {
  const useStyle = styleHookSingleton();
  const Sheet: FC<SheetProps> = ({ styles, dynamic }) => {
    useStyle(styles, dynamic);
    return null;
  };
  return Sheet;
};
