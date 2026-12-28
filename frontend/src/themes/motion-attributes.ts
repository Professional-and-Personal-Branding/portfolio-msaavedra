/** Atributo que marca una sección animada como ya vista; el estado inicial oculto lo declara `theme.css`. */
export const ENTERED_ATTRIBUTE = 'data-motion-entered';

/**
 * ¿Puede el navegador animar la entrada solo con CSS? La misma condición que el `@supports` de
 * `theme.css` (D1 de `relook-motion`): el mismo motor responde las dos. A prueba de `CSS` ausente
 * (jsdom, SSR): ahí devuelve falso y la sección usa la rama `on`.
 */
export function supportsScrollDrivenEntrance(): boolean {
  return (
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('animation-timeline: view()')
  );
}
