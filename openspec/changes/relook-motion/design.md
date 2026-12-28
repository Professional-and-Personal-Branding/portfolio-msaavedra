# Design — relook-motion

## Context

**Estado actual de la entrada (D7 de `improve-mobile-performance`):**

- **`MotionSection`** (`frontend/src/themes/motion-section.tsx`):
  - es siempre la misma `<section>`, con `data-motion` en `'on'` u `'off'` según `animationsEnabled` (`:53`);
  - con `'on'` importa `./entrance-animation` en un efecto (`:38`); si falla la importación, marca `data-motion-entered` (`:43`);
  - aplica `content-visibility: auto` (`:18`), que `adopt-browser-support-policy` mueve detrás de `supports-[…]:`;
  - su prop `delay` no tiene llamadores: los nueve usos (`Certifications`, `Contact`, `Education`, `ExperienceTimeline`, `Presence`, `Projects`, `Repositories`, `SkillsGrid`, `Stats`) no la pasan.
- **`animateOnEnter`** (`entrance-animation.ts`):
  - `inView` de `motion` con `margin: '-40px'` y `animate` de `motion/mini`, sobre `opacity` y `transform`, en 0,55 s con `easeOut`;
  - al terminar limpia el `style` en línea y marca `data-motion-entered`.
- **`theme.css`:**
  - `:303`: `[data-motion='on']:not([data-motion-entered]) { opacity: 0; transform: translateY(20px) }`;
  - `@media print`: fuerza `opacity: 1` y `transform: none` con `!important` en `[data-motion='on']`.
- **`animationsEnabled`** (`theme-provider.tsx:85`) es `effects.animations && !prefers-reduced-motion`. `--t-motion` (`css-vars.ts:127`) vale `1` o `0` según `effects.animations` y se inyecta en el contenedor `[data-theme]`.
- **Precedente para declarar variables derivadas.** `:root, [data-theme]` (`theme.css:153`) ya se usa para la escala tipográfica, porque «`var()` se resuelve donde se declara la propiedad».
- **El constructor.** La vista previa en modo Móvil (un `iframe`) monta el tema con las animaciones apagadas desde `add-builder-action-bar-and-preview-modes` (`PreviewPanel.tsx:78-81`): la entrada observaba la ventana del panel y nunca disparaba.

**Lo que dice la propuesta** (Movimiento y F4):

- tokens `--t-dur-*` y `--t-ease-*`;
- entrada scroll-driven con detección y `motion/mini` como alternativa;
- keyframe con `to` explícito (O-1);
- nada con `reduce` ni en impresión;
- criterio de cierre: `motion-section` y `entrance-animation` cubren las dos ramas y `perf:budget` queda en verde.

## Goals / Non-Goals

**Goals:**
- Donde hay soporte, la entrada se hace solo con CSS y sin JS.
- Que ninguna rama pueda dejar una sección oculta o corrida.
- Movimiento por tokens.
- Medir el ahorro.

**Non-Goals:**
- Transiciones entre perfiles (F5).
- Escalonar tarjetas.
- Tocar el panel.

## Decisions

### D1 — Tres valores de `data-motion`, decididos al renderizar

`motion-attributes.ts` suma `supportsScrollDrivenEntrance()`:

```ts
typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline: view()')
```

`MotionSection` calcula `data-motion` así:

| Condición | `data-motion` | Qué pasa |
|---|---|---|
| `!animationsEnabled` | `off` | Nada se anima ni se importa |
| `animationsEnabled` y soporte | `scroll` | Solo CSS; **no** se importa `entrance-animation` |
| `animationsEnabled` sin soporte | `on` | Como hoy: importación diferida de `entrance-animation` |

La condición de JS y la del `@supports` de CSS son la misma cadena: el mismo motor responde las dos. jsdom no implementa `CSS.supports`, así que por defecto los tests caen en `on`, como hoy, y la rama `scroll` se prueba con `vi.stubGlobal('CSS', { supports: () => true })`.

Alternativa descartada: **un solo `data-motion='on'` y que el `@supports` pise la regla oculta**, como en la propuesta. Con el keyframe sobre `translate`, la regla estática `transform: translateY(20px)` sigue aplicada debajo de la animación y la sección queda corrida 20 px para siempre. Si se anima `transform`, funciona mientras la animación aplique; pero si la línea de tiempo queda inactiva, vuelve la regla oculta y la sección desaparece. Es la misma familia de error que O-1. Con un valor propio, la rama CSS no tiene estado oculto estático.

Alternativa descartada: **decidir con CSS y JS por separado**: el CSS anima siempre que hay soporte y el JS chequea también antes de importar. Funciona igual, pero el atributo no diría qué rama corre, y los tests y el manual no tendrían qué mirar.

### D2 — Keyframe con `from` y `to` explícitos, sin estado oculto estático

En `theme.css`:

```css
@keyframes t-enter {
  from { opacity: 0; translate: 0 20px; }
  to   { opacity: 1; translate: none; }
}
@supports (animation-timeline: view()) {
  @media screen and (prefers-reduced-motion: no-preference) {
    [data-motion='scroll'] {
      animation: t-enter var(--t-ease-out) both;
      animation-timeline: view();
      animation-range: entry 0% entry 40%;
    }
  }
}
```

- **`both` hace las dos mitades.** Antes del rango vale `from`, que es el estado oculto, y después vale `to`.
  - Una sección que ya está entera en pantalla al cargar queda después del rango, o sea visible.
  - Si la línea de tiempo no se puede resolver (por ejemplo, un ancestro con `display: none`), la animación no aplica y la sección se ve: no hay regla estática que la oculte.
- **`animation-duration`** queda en `auto`, que es lo que corresponde a una línea de tiempo de desplazamiento. `--t-motion` no interviene: con el tema sin animaciones, la rama ya es `off` (D1).
- **El rango `entry 0% entry 40%`** es el de la propuesta: la sección termina de entrar cuando recorrió el 40 % de su entrada. Es un valor de diseño y puede ajustarse sin cambiar la spec.
- **La regla de `theme.css:303` queda solo para `on`**, como hoy.
- **El constructor.** Dentro de un contenedor con desplazamiento propio (el lienzo del constructor), `view()` usa el ancestro con desplazamiento más cercano y no la ventana. Es justo lo que fallaba con `inView`. El `iframe` del modo Móvil sigue con las animaciones apagadas y no cambia.

Alternativa descartada: **animar `transform`** en lugar de `translate`. Con D1 ya no hay conflicto con la regla estática. `translate` es Widely available y no se compone con un `transform` que la sección pudiera tener por otro motivo.

### D3 — Tokens de movimiento declarados en el contenedor del tema

En `theme.css`, junto a la escala tipográfica:

```css
:root,
[data-theme] {
  --t-dur-fast: 120ms;
  --t-dur-base: calc(200ms * var(--t-motion));
  --t-dur-slow: calc(450ms * var(--t-motion));
  --t-ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
  --t-ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
}
```

- **Por qué en `[data-theme]`:** `--t-motion` llega por `style` al contenedor del tema. Si los tokens se declararan solo en `:root`, se calcularían con el `--t-motion` de `:root` (siempre `1`) y no con el del tema.
- **`--t-dur-fast` no escala** con `--t-motion`: es la respuesta a una interacción (hover, foco) y no una animación decorativa. Así está en la propuesta.
- **`@theme inline`** suma `--ease-theme-out: var(--t-ease-out)` y `--ease-theme-in-out: var(--t-ease-in-out)` (utilidades `ease-theme-out` y `ease-theme-in-out`). Las duraciones se usan con la forma de variable de Tailwind 4 (`duration-(--t-dur-base)`): no hay un *namespace* de duración que valga la pena.
- **Adopción en este change:**
  - `surface-card` pasa a `transition: border-color var(--t-dur-fast) var(--t-ease-out)`;
  - la rama `on`: `ENTRANCE_DURATION = 0.45` y `ease: [0.2, 0.8, 0.2, 1]`, los valores de `--t-dur-slow` y `--t-ease-out`. Motion recibe números y no puede leer el token: un custom property sin registrar no devuelve un valor calculado (`getComputedStyle` daría `calc(450ms * 1)`). `theme-css.spec.ts` compara la constante con el token del CSS.
- **La F5** usa `--t-dur-base` para la transición entre perfiles.

Alternativa descartada: **emitir los tokens desde `css-vars.ts`.** Sumaría cinco variables a cada `style` del tema y tests en `css-vars.spec.ts`, cuando ninguna depende de los datos del tema salvo por `--t-motion`.

### D4 — Impresión y movimiento reducido

- **Movimiento reducido.** Con `prefers-reduced-motion: reduce`, `animationsEnabled` es falso, así que la rama es `off`, sin CSS animado ni importación. Además, el bloque CSS está dentro de `(prefers-reduced-motion: no-preference)`: si las preferencias cambian con la página abierta, la regla deja de aplicar antes del re-render.
- **Impresión.**
  - El bloque animado está dentro de `@media screen`.
  - `@media print` pasa de `[data-motion='on']` a `[data-motion='on'], [data-motion='scroll']`, con `opacity: 1`, `transform: none`, `translate: none` y `animation: none`, todo `!important`. Las declaraciones `!important` del autor ganan a las animaciones en la cascada.
  - Igual, la vista pública no se imprime: imprime `PrintableSheet`, que no usa `MotionSection`.

### D5 — Medición del ahorro (supuesto de la propuesta)

Con `npm run build` sobre la rama:

1. Identificar en `dist/assets` el chunk de `entrance-animation` y los chunks de `motion` que importa. Anotar el gzip de cada uno (el mismo cálculo de `perf:budget`: gzip nivel por defecto, 1 KB = 1000 bytes).
2. Con Chrome (`puppeteer-core`, como `a11y:check`) contra el `dist/` servido, abrir `/tech-lead-dotnet`, bajar hasta el pie y registrar las peticiones de JS:
   - con soporte, ninguna al chunk de la entrada;
   - con la detección forzada a falso (`CSS.supports` sobrescrito antes de cargar, con `evaluateOnNewDocument`), el chunk se pide una vez.
3. Anotar en `verification/` del change y en «Supuestos sin verificar» de la propuesta los KB gzip que se ahorran y en qué navegadores. La propuesta estimaba «unos 3 KB».

No hay umbral: el cierre de la fase es que el ahorro quede medido, no un número.

### D6 — Manual: TC-75

**TC-75 — La entrada de las secciones acompaña el desplazamiento y nunca deja contenido oculto.** Pasos:

1. En Chrome, `/tech-lead-dotnet`: al bajar, cada sección aparece con un fundido corto. `data-motion="scroll"` en las secciones, y la pestaña Red no muestra el chunk de la entrada.
2. Con `prefers-reduced-motion: reduce` (emulación de DevTools): sin animación y `data-motion="off"`.
3. Con un tema sin animaciones (`?theme=minimal`): igual que el paso 2.
4. Imprimir: todas las secciones visibles en la vista previa de impresión del navegador.
5. Firefox, o un navegador sin `animation-timeline`: `data-motion="on"`, la entrada con Motion y ninguna sección queda oculta al llegar al pie.
6. En el constructor, la vista previa de escritorio: las secciones se ven al desplazar el lienzo.

Sin capturas: el movimiento no se ve en una imagen fija. Se actualizan la tabla de la suite y el índice lateral de `index.html`.

## Risks / Trade-offs

- **El aspecto cambia entre navegadores.** En la rama `scroll` la entrada sigue al desplazamiento (si el usuario se detiene a mitad, la sección queda a mitad del fundido). En la rama `on` es una animación por tiempo. Es aceptado y es lo que propuso el panel. La mitad del fundido dura poco, porque el rango termina al 40 % de la entrada.
- **Secciones muy altas** (Experiencia): el 40 % de la entrada de una sección más alta que la ventana equivale al 40 % del alto de la ventana. El contenido de arriba de la sección se lee con algo de transparencia durante ese tramo. Mitigación: el rango es ajustable sin tocar la spec, y se revisa en el paso 1 de TC-75 a 375 px.
- **`content-visibility: auto` y `view()`.** Una sección omitida conserva su caja (`contain-intrinsic-size`), así que la línea de tiempo se calcula igual. Se comprueba en el paso 1 de TC-75 y en `a11y:check`, que recorre la página y mide el contraste: una sección a mitad del fundido daría falsos positivos.
- **`a11y:check` y `perf:check` en Chrome** pasan a la rama `scroll`. Hoy la entrada con Motion ya existe, y `a11y:check` ya espera o desplaza; si una medición de contraste cae a mitad del fundido, el script debe desplazar hasta pasar el rango. Se verifica en la tarea 4.2.
- **La duración de la rama `on` baja de 550 a 450 ms.** Es un cambio visual menor, alineado al token.

## Migration Plan

Sin migración de datos. Volver atrás es revertir el PR. La rama `on` es la de hoy, así que revertir solo el bloque `@supports` deja todo como estaba.

## Open Questions

Ninguna bloqueante.

- **Decidido sin preguntar:**
  - el valor `scroll` (D1);
  - `translate` en el keyframe (D2);
  - tokens en `[data-theme]` (D3);
  - 450 ms en la rama `on` (D3);
  - TC-75 sin capturas (D6).
- **Supuesto:** que `animation-timeline` siga en la lista de Newly available del check de `adopt-browser-support-policy`. Si la tarea 2.1 de ese change la reclasifica como Limited, el `@supports` igual se mantiene: la rama `on` es su respaldo.

## Notas de implementación (2026-12-28)

- **`a11y:check` apaga la entrada scroll-driven (tarea 4.2).** El diseño preveía que el script desplazara «hasta pasar el rango», pero tras volver al tope las secciones de más abajo quedan antes de su rango (transparentes) y axe daba 3 a 10 `color-contrast` por página. `settle()` pone `animation: none` por CSSOM (la CSP lo admite; un `<style>` o `style=` en el HTML no) y se audita el estado final. Con eso: 124 cargas, 0 `serious`/`critical`, «Violaciones de CSP: ninguna».
- **Lighthouse mide un instante a mitad del fundido.** En `/ejemplo-backend` a 412 px, `perf:check` informa Accessibility 96 (mediana) por un `color-contrast` de 4,42 en un `text-text-dim` (`#768296` sobre `#141b2b`): es el color mezclado de una sección que asoma en el pliegue; el color final es `rgb(136, 150, 170)`. Lo pide la propiedad del mecanismo (la opacidad sigue al desplazamiento) y el umbral de A11y (90) pasa. Si molesta, se acorta el rango `entry 0% entry 40%` (valor de diseño, D2) o se arranca desde una opacidad mayor.
- **Medición con la base de ejemplo.** `/tech-lead-dotnet` no existe en `seed:example`: la medición de red, `perf:check` y TC-75 usan `/ejemplo-backend` (`PERF_CHECK_PROFILE`, `A11Y_CHECK_PROFILE`). Chrome es el de Windows (159) y la imagen de `frontend/Dockerfile` corre en Docker Desktop con `API_ORIGIN` apuntando al host.
- **Paso 5 de TC-75 emulado.** No había Firefox instalado: la rama `on` se ejercitó forzando `CSS.supports('animation-timeline…')` a falso con `evaluateOnNewDocument`.
- **El minificador de CSS fusiona** `transform: none` y `translate: none` de la regla de impresión en `transform: translate(0)`; con `animation: none` y sin `translate` estático, el resultado es equivalente.
- **`animation-range`** sale minificado como `entry entry 40%` (equivale a `entry 0% entry 40%`).
