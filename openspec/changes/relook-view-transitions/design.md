# Design — relook-view-transitions

## Context

**Router** (verificado en `73925e9`):

- `App.tsx:9` crea un data router mínimo con una sola ruta comodín: `createBrowserRouter([{ path: '*', element: <AppRouter /> }])`. Existe para que funcione `useBlocker` (D1 de `polish-builder-and-edge`).
- Las rutas reales son declarativas, dentro de `AppRouter` (`router.tsx`): `/` (`HomePage`, que es `CuratedProfileView slug="all"`), `/admin/*` y `/:slug` (`CuratedProfilePage`).
- `RouterProvider` se importa de `react-router` y no de `react-router/dom`, así que no hay `flushSync`. Con `viewTransition`, React Router toma el camino asíncrono: envuelve la actualización en `document.startViewTransition` y espera a que la ruta nueva se confirme en el DOM (`react-router/dist/development/lib/components.js:214`). Si `startViewTransition` no existe, navega sin transición (`:142`).

**Datos:**

- `useCuratedProfile` (`use-curated-profile.ts:58-64`) usa la clave `['curated-profile', slug, locale, token, via, src]`.
- Su `placeholderData` solo devuelve datos si `previousQuery?.queryKey[1] === slug`.
- El estado pasa por `useDeferredValue` (`:75`).
- `staleTime` es de 5 minutos y `refetchOnWindowFocus` está apagado (`query-client.ts:32-38`): una consulta en caché no se vuelve a pedir al montar.
- La primera carga toma la respuesta de `public/profile-prefetch.js` si coincide la clave (`early-profile.ts`; spec `web-performance` § Petición temprana del perfil: «una sola petición y una sola visita»).
- Cada `GET /api/curated-profiles/:slug` exitoso registra un `ProfileView` (spec `profile-view-analytics`).

**Navegaciones entre perfiles:**

- Desde la home, `ProfileLink` (`ProfileMenu.tsx:157-182`) lleva a `/:slug`. Es un `Link` de React Router que conserva `lang`, `theme` y `layout` y no lleva `token`, `via` ni `src` (`profile-link.ts`).
- El nombre de la barra (`TopBar.tsx:45`, `useProfileLink('all')`) lleva a `/`.
- En `/:slug` no hay enlaces a otros perfiles (spec `public-portfolio-frontend`).
- Las dos rutas montan una `CuratedProfileView` nueva.

**Render en dos tiempos:**

- `useStagedSections` (`use-staged-sections.ts`) muestra primero solo el hero y revela el resto en una transición de React.
- `CuratedProfileView` reserva `min-h-screen` mientras está `pending`.

**Foco:**

- `<main id="contenido" tabIndex={-1}>` es el destino de `SkipLink`.
- El h1 del hero tiene `id="hero-title"` (`Hero.tsx:36-37`) y no tiene `tabIndex`.
- Ninguna navegación mueve el foco hoy.

**CSP** (`frontend/Caddyfile:97`): `style-src 'self'` más dos hashes, sin `'unsafe-inline'`. React escribe los `style` del tema por CSSOM, que la CSP no bloquea; un `<style>` nuevo o un atributo `style=` en el HTML sí se bloquearían.

**F4:**

- tokens `--t-dur-base` (200 ms × `--t-motion`) y `--t-ease-in-out` en `:root, [data-theme]`;
- `perf:check` de su tarea 4.3, que es la línea base.

## Goals / Non-Goals

**Goals:**
- Un fundido corto entre perfiles con el perfil nuevo ya pintado: sin esqueleto en la foto.
- El foco en el título del perfil nuevo.
- Ni visitas de más ni regresión del arranque.

**Non-Goals:**
- Precarga especulativa.
- Loaders.
- Transiciones con atrás y adelante.
- Elementos compartidos animados.

## Decisions

### D1 — Pedir el perfil al hacer clic y navegar cuando llega

`features/navigation/profile-navigation.ts` exporta `useProfileNavigation()`. Devuelve `onProfileLinkClick(event, to, slug)` y el estado `pendingSlug`.

1. **Si la transición no corresponde** (D2), retorna sin tocar el evento: el `Link` navega como hoy.
2. **Si corresponde:**
   - `event.preventDefault()` y `pendingSlug = slug`;
   - pide `queryClient.fetchQuery({ queryKey: curatedProfileQueryKey(slug, { locale, token: null, via: null, src: null }), queryFn })`, con el mismo `queryFn` de `useCuratedProfile`;
   - corre una carrera contra un temporizador de **1000 ms**.
3. **Si gana la respuesta:** `navigate(to, { viewTransition: true, state: { focusProfileHeading: true } })`.
4. **Si gana el temporizador o la petición falla:** `navigate(to, { state: { focusProfileHeading: true } })`, sin transición. La vista monta, `useQuery` se engancha a la petición en vuelo (TanStack deduplica por clave) o muestra el error como hoy.
5. **Un segundo clic** mientras hay un `pendingSlug` cancela la espera anterior: gana el último destino.

`curatedProfileQueryKey(slug, opts)` se extrae de `use-curated-profile.ts` y la usan el hook y la navegación. Si las dos claves divergieran, habría dos peticiones y dos visitas; un test lo cubre.

**Hallazgo de la implementación: la opción `viewTransition` exige el router de datos.** Las rutas reales son declarativas (`<Routes>` dentro de la ruta comodín). Bajo un `<Routes>`, `useNavigate()` navega por el `navigator` del router, que descarta `viewTransition` (`react-router/dist/development/lib/components.js:261`), y `<Link viewTransition>` pasa por el mismo camino: la transición no llegaría a `document.startViewTransition`. El hook navega entonces con `router.navigate(to, { viewTransition: true, state })`, con el router de `UNSAFE_DataRouterContext`; sin router de datos o sin respuesta a tiempo usa `useNavigate()` sin transición. No cambia la decisión (primero los datos, después la navegación) ni suma dependencias; solo es la vía para pedir la opción.

**Detalles de la implementación (sin cambio de diseño):**
- El tope de 1000 ms y la cancelación por un segundo clic son del módulo y no de cada enlace (un contador de intento compartido): gana el último destino aunque los dos clics sean en enlaces distintos del menú.
- El temporizador no se limpia al desmontar el enlace: el menú de escritorio se cierra al elegir y desmonta el `ProfileLink`, y la navegación igual tiene que ocurrir al vencer el tope. Por eso `aria-busy` y el cursor `progress` solo se ven en el panel móvil, que se mantiene abierto hasta navegar (se cierra al navegar); en el menú de escritorio, que Radix cierra al elegir, la espera no tiene indicio visible. Es el comportamiento de menor costo; si hiciera falta, el indicio iría en el disparador.
- Atrás y adelante: React Router vuelve a aplicar la transición a una navegación POP entre dos rutas que ya la usaron (`appliedViewTransitions`). El hook no espera datos en ese caso: con el perfil en la caché de 5 minutos el hero ya está; sin él, la foto nueva puede ser el esqueleto. Se anota en TC-76 y no se cambia (sería reemplazar el comportamiento de React Router).

**Por qué no las otras opciones.** Evidencia del router y de los datos actuales:

- **Loader de React Router** (`loader` + `ensureQueryData`). Las rutas son declarativas, dentro de una sola ruta comodín (`App.tsx:9`), y un loader exige pasarlas a objetos de ruta. Además, en la carga inicial React Router corre los loaders antes de renderizar: la barra y el esqueleto esperarían a la API, y se rompería el acople con `profile-prefetch.js`, que hoy adelanta esa petición en paralelo al bundle. Es justo lo que cuida «Petición temprana del perfil» y lo que pone en riesgo el LCP.
- **`placeholderData`.** Solo sirve dentro de la misma observación. Acá la ruta cambia de elemento (`HomePage` y `CuratedProfilePage`) y la vista se vuelve a montar sin datos previos. Aunque se conservaran, la transición cruzaría al perfil viejo con el tema viejo.
- **Precarga al pasar el puntero o al enfocar.** Cada respuesta exitosa registra una visita: recorrer el menú con las flechas contaría visitas a todos los perfiles enfocados. Evitarlo pediría un endpoint o un parámetro que no cuente visitas: un cambio de contrato y de la regla de `profile-view-analytics`, desproporcionado para esta fase. Además, en el teléfono no hay puntero.
- **`<Link viewTransition>` sin esperar.** Es O-2: la foto nueva sería el esqueleto.

**El tope de 1000 ms** es un valor de diseño. Por encima de eso, la espera sin cambio visible se siente como un clic perdido; la navegación sin transición muestra el esqueleto, que al menos da respuesta. Mientras se espera, el enlace lleva `aria-busy="true"` y la clase `cursor-progress`.

### D2 — Cuándo corresponde la transición

Se tienen que cumplir todas estas condiciones:

- clic primario (`event.button === 0`) sin `ctrl`, `meta`, `shift` ni `alt`, y sin `defaultPrevented`;
- `animationsEnabled` del `ThemeContext` de la página actual (tema con animaciones y sin `prefers-reduced-motion: reduce`);
- `typeof document.startViewTransition === 'function'` (detección; cumple el check de `adopt-browser-support-policy`);
- el `pathname` destino es distinto del actual.

Si falta alguna, no hay espera ni transición: el comportamiento es el de hoy, con el foco al título de D4.

Alternativa descartada: **esperar los datos también sin soporte de view transitions.** Evitaría el esqueleto, pero agregaría hasta 1 s de espera sin ninguna animación que lo justifique.

### D3 — CSS de la transición

En `theme.css`:

```css
@supports (view-transition-name: none) {
  @media screen and (prefers-reduced-motion: no-preference) {
    ::view-transition-old(root),
    ::view-transition-new(root) {
      animation-duration: var(--t-dur-base);
      animation-timing-function: var(--t-ease-in-out);
    }
    .vt-topbar { view-transition-name: topbar; }
  }
}
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*),
  ::view-transition-old(*),
  ::view-transition-new(*) { animation: none !important; }
}
```

- **Sin morfología:** el fundido por defecto de la raíz con el token de duración. La barra superior (`TopBar`, clase `vt-topbar`) forma su propio grupo y no se funde con el resto. Si el tema del perfil destino es otro, la barra cambia de color en su grupo, sin desplazarse.
- **Los pseudo-elementos `::view-transition-*` cuelgan de `<html>`** y resuelven `--t-dur-base` con el valor de `:root` (200 ms, `--t-motion` 1). Eso alcanza: con el tema sin animaciones, D2 ya no pide la transición.
- **El bloque con `reduce`** es una segunda red, por si una transición la inicia otra cosa. El check de `adopt-browser-support-policy` lo acepta: solo apaga animaciones.
- **Impresión:** las transiciones no corren al imprimir, y todo el bloque animado está dentro de `@media screen`.
- **CSP:** todo va en `theme.css`, servida desde `'self'`. React Router no inyecta estilos, y los pseudo-elementos son del navegador. El nombre se da por clase y no por `style`.

Alternativa descartada: **un fundido más un desplazamiento del contenido** (`slide`). Sería más llamativo, pero la propuesta pide «transiciones sobrias entre perfiles» con 200 ms.

### D4 — Foco al título después de cambiar de perfil

- `Hero.tsx`: el h1 suma `tabIndex={-1}`. No entra en el orden de tabulación; solo puede recibir foco por programa.
- `CuratedProfileView`: un efecto que mira `location.state?.focusProfileHeading` y `location.key`. Cuando el estado es `success` y el hero ya está en el DOM, enfoca `#hero-title`. Si la navegación termina en `notFound`, `needsToken` o `error`, enfoca el `<main id="contenido">`.
  - Se enfoca una sola vez por `location.key` (una referencia guarda la última clave atendida), así que un cambio de idioma o de tema posterior no vuelve a mover el foco.
  - La carga inicial y atrás/adelante no traen ese estado, así que no mueven el foco.
- **Con transición:** el foco se pone después de la confirmación del DOM nuevo, que es cuando React Router resuelve la transición. El efecto corre al confirmarse la ruta, así que el orden ya es ese.
- **El menú de Radix:** al desmontarse con la ruta, devuelve el foco a un disparador que ya no existe. El efecto corre después, en la vista nueva, así que gana.

Alternativa descartada: **enfocar el `<main>` siempre.** El lector de pantalla anunciaría todo el contenido; el h1 anuncia el nombre, que es lo que cambia.

### D5 — Medición y regla de descarte (decisión del owner del 2026-12-28)

La regla del owner es: «si el LCP retrocede o la mediana de Performance de `perf:check` baja de 85, se descarta y queda solo un fundido, o nada».

- **Línea base:** `verification/4.3-perf.txt` de `relook-motion` (`PERF_CHECK_RUNS=5`, `PERF_CHECK_MIN_PERFORMANCE=85`, la misma base de ejemplo y la misma máquina). Si se mide en otra máquina, se vuelve a medir la línea base sobre la rama de la F4 en la misma sesión.
- **Medición de esta rama:** mismo comando y misma base.
- **«Retrocede el LCP»:** la mediana de LCP de alguna de las tres páginas públicas sube más de **100 ms** respecto de la línea base. El margen separa la regresión del ruido de Lighthouse con simulación; ver Open Questions.
- **Si se descarta:**
  1. se quitan el CSS de D3, la espera y el `viewTransition` de D1 (el `Link` vuelve a navegar directo);
  2. se conserva D4 (foco), que no tiene costo de arranque;
  3. si la regresión se atribuye a la espera o al hook, se puede quedar solo con el fundido de la raíz (`<Link viewTransition>` sin espera, con el esqueleto). Esa variante se vuelve a medir con la misma regla;
  4. se anota en `docs/relook/PROPUESTA-RELOOK.md`.
- **Por qué casi no hay riesgo de arranque:** `perf:check` mide cargas en frío, y la transición solo actúa en navegaciones internas. El costo posible está en los bytes que suma el hook al arranque (el nombre de la barra está en `TopBar`). `perf:budget` lo vigila.

### D6 — Auditoría con navegación real

`check-a11y.mjs` suma la entrada `home-menu-navegacion` (escritorio y móvil):

1. en `/`, abrir el menú de perfiles con el teclado;
2. elegir el primer perfil con Enter;
3. esperar `#hero-title`;
4. exigir que `document.activeElement` sea `#hero-title`, y correr axe y el vigilante de CSP.

Con `prefers-reduced-motion` emulado como `reduce`, una segunda pasada exige lo mismo (foco y sin violaciones) y que no haya habido transición. Para saberlo, el script envuelve `document.startViewTransition` con `evaluateOnNewDocument` y cuenta las llamadas, sin cambiar su comportamiento.

### D7 — Manual: TC-76

**TC-76 — Cambiar de perfil sin perder el lugar ni el foco.** Pasos:

1. En Chrome, desde la home, elegir un perfil del menú: un fundido corto, el perfil aparece ya con su hero (sin esqueleto) y el foco queda en el nombre.
2. Con el teclado: lo mismo, y Tab sigue desde el hero.
3. Volver con el nombre de la barra: el mismo fundido hacia la home.
4. En la red, una sola petición a `/api/curated-profiles/<slug>` por cambio, y el Dashboard suma una sola visita.
5. Con `prefers-reduced-motion: reduce`: sin fundido, con el foco igual.
6. Con la red limitada («Slow 4G»): pasado 1 s navega sin transición y muestra el esqueleto.
7. Ctrl+clic: abre en otra pestaña, sin espera.
8. Atrás del navegador: sin transición.

Sin capturas.

## Risks / Trade-offs

- **Hasta 1 s sin cambio visible después del clic.** Mitigación: `aria-busy` y el cursor de espera, y el tope de 1 s. Con la API en la misma red privada (Railway), la respuesta suele llegar antes. Se observa en el paso 6 de TC-76.
- **La foto nueva tiene solo el hero.** El resto se revela después (`useStagedSections`), mientras el fundido ya corre. El pliegue visible es el hero, así que no se nota; si se notara, se acepta como está.
- **Doble visita por claves divergentes.** Mitigación: `curatedProfileQueryKey` única y un test que cuenta las peticiones con MSW. También el paso 4 de TC-76 contra la base.
- **Temas distintos entre perfiles:** el fondo cambia de color con el fundido. Es lo esperado.
- **Radix y el foco:** si el foco vuelve al disparador después del efecto, el test de D4 y la entrada de D6 lo detectan.
- **jsdom no tiene `startViewTransition`.** Los tests lo simulan (`vi.stubGlobal` sobre `document`) y la entrada de `a11y:check` lo cubre en Chrome.

## Migration Plan

Sin migración de datos. Volver atrás es revertir el PR. La regla de descarte (D5) es una vuelta atrás parcial prevista dentro del mismo change.

## Open Questions

1. **Umbral de «retrocede el LCP»** [no bloqueante]. Opciones:
   - (a) cualquier aumento de la mediana;
   - (b) más de 100 ms;
   - (c) más de un 5 %.

   **Recomendación: (b).** Lighthouse con simulación da medianas estables, pero no idénticas entre corridas. (a) haría depender el descarte del ruido, y (c) es un margen mayor que (b) cuando el LCP pasa de 2 s (hoy está en 2,7 s a 375 px). Si el owner prefiere otro valor, solo cambia el umbral de D5 y del requisito de `web-performance`.

**Decidido sin preguntar:**
- esperar con `fetchQuery` y no con loader ni precarga (D1);
- el tope de 1000 ms (D1);
- el foco también sin transición (D4);
- la descripción de la variante «solo fundido» (D5).
