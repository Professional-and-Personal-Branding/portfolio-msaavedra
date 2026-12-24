const SHEET_SELECTOR = 'link[rel~="stylesheet"], style';

const isSheet = (node: Node): node is HTMLLinkElement | HTMLStyleElement =>
  node instanceof Element && node.matches(SHEET_SELECTOR);

/**
 * Copia al `head` de `target` las hojas de estilo del `head` de `source` (`<link rel=stylesheet>` y
 * `<style>`) y las mantiene sincronizadas: agrega las que llegan después (fuentes del tema, estilos
 * de Vite en desarrollo), quita las que se retiran y repite el texto de un `<style>` que cambia.
 * Devuelve cómo deshacerlo (D7 de `add-builder-action-bar-and-preview-modes`).
 */
export function syncStyles(source: Document, target: Document): () => void {
  const copies = new Map<Node, Node>();

  const add = (node: HTMLLinkElement | HTMLStyleElement) => {
    if (copies.has(node)) return;
    const copy = target.importNode(node, true);
    copies.set(node, copy);
    target.head.appendChild(copy);
  };

  source.head.querySelectorAll<HTMLLinkElement | HTMLStyleElement>(SHEET_SELECTOR).forEach(add);

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'childList' && record.target === source.head) {
        record.addedNodes.forEach((node) => {
          if (isSheet(node)) add(node);
        });
        record.removedNodes.forEach((node) => {
          const copy = copies.get(node);
          if (!copy) return;
          copy.parentNode?.removeChild(copy);
          copies.delete(node);
        });
      } else {
        // El texto de un <style> (hoja de Vite que se reemplaza): se repite en la copia.
        const owner =
          record.target instanceof Element ? record.target : record.target.parentElement;
        const style = owner?.closest('style');
        const copy = style ? copies.get(style) : undefined;
        if (style && copy) copy.textContent = style.textContent;
      }
    }
  });
  observer.observe(source.head, { childList: true, subtree: true, characterData: true });

  return () => {
    observer.disconnect();
    copies.forEach((copy) => copy.parentNode?.removeChild(copy));
    copies.clear();
  };
}

/** Título y `lang` del documento del marco: lo que un lector de pantalla anuncia al entrar. */
export function describeFrameDocument(doc: Document, title: string, lang: string): void {
  doc.title = title;
  doc.documentElement.lang = lang;
}

/**
 * El `about:blank` de un `iframe` sin `src` nace en modo quirks (sin doctype): ahí las alturas de
 * `html` y `body` se calculan distinto y el documento no se desplaza como en un teléfono. Se
 * reescribe con un doctype para dejarlo en modo estándar, igual que el sitio público.
 */
export function ensureStandardsMode(doc: Document): void {
  if (doc.compatMode !== 'BackCompat') return;
  doc.open();
  doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body></body></html>');
  doc.close();
}
