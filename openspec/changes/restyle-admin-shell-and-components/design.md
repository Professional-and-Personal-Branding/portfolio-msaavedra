# Design — restyle-admin-shell-and-components

## Context

Ver `proposal.md`. Estado verificado el 2026-12-26 sobre `3155e5e` (punta de `feat/add-ai-translation-assist`, con los changes 1 a 15), suponiendo fusionados F1 (`--t-border-strong`, `--t-accent-tint`, `--t-surface-raised`, `--t-success`/`--t-danger`, `documentColorScheme`, medición de contorno), F2 (`--t-control-h`, `--t-step-*`, mínimo de 0,75rem, medición táctil pública, tope de CLS) y F3 (`Badge` `tint`, pestañas con subrayado, `Table` con `caption`/`stickyHeader`/`stackBelow`, superficies elevadas, `forced-colors`, `gradient-usage.spec.ts` sobre la vista pública):

- **Shell.** `AdminShell` envuelve todo `BackofficeApp`, login incluido, con `<ThemeProvider presetSlug="modern-dark">`, `ActionBarInsetProvider`, `SaveShortcutProvider` y el `Toaster` desplazado por la barra fija (change 2). `AdminLayout` arma el `<header>` con el `Sheet` (`xl:hidden`), la barra horizontal (`hidden xl:flex`, nueve `NavLink`), **Ver portafolio** y el menú **Cuenta** (nombre, «Cuenta y contraseña», «Cerrar sesión»; change 1), la franja `SessionExpiryNotice` (change 5) y un `<main id="contenido">` `max-w-6xl` (el header es `max-w-7xl`). El contador de Revisión es `ReviewCounter` (change 11). Integraciones no está en `NAV` (D25).
- **Pruebas del shell.** `AdminLayout.responsive.test.tsx` fija clases (`xl:hidden`, `hidden xl:flex`, `overflow-x-auto`, `px-3 xl:px-1.5`, `max-w-7xl`/`max-w-6xl`, `hidden sm:inline lg:hidden`); `AdminShell.a11y.test.tsx` cubre el salto al contenido, un solo `<main>`, el foco al cerrar un diálogo, el `<main>` del login y el contador con axe.
- **Tamaños.** Después de la F2, `sm` (`h-8`), `xs` (`h-6`), `icon-sm` (`size-8`), `icon-xs` (`size-6`) y `Select` `data-[size=sm]:h-8` siguen fijos. `IconButton` (change 2) envuelve los botones de solo ícono con su `size`.
- **Degradados en el panel.** `ProfileBuilderPage.tsx` (tag activo con `bg-brand-gradient`), `DashboardPage.tsx` (`StatCard` con `text-gradient`, `DayBars` con `bg-brand-gradient`) y `LoginPage.tsx` (ícono de marca).
- **Dashboard.** Orden actual: `PageHeader` con el rango, `ApplicationsStrip`, `IntegrationsNotice`, `AiUsageNotice`, `ProfileStrip` (change 12), tres `StatCard` (visitas con la comparación del período anterior, perfiles vistos, idiomas), barras por día, y en grilla **Por perfil**, **Por idioma**, **Por origen**, **Por enlace**, **Por portal** y **Por tipo**. «Para hacer hoy» vive en Postulaciones (`FollowUpSummary`, change 9) con `?seguimiento=hoy|estancadas`. `RANGE_OPTIONS` ofrece 7, 30, 90 y 365 días.
- **Customizador.** `ThemeCustomizerPanel.tsx`: `FONTS` propio, radio con `Input` libre (`tokens.layout.radius`, hoy en px), `ColorField` con `Label` sin `htmlFor` y un `input type="color"` con `border-border` (la medición de contorno de la F1 ya obliga a corregirlo). El backend no valida `layout.radius`.
- **CI.** `web-quality` corre la matriz `[a11y, a11y-example, lighthouse]`; las dos de accesibilidad auditan el panel con `A11Y_CHECK_ADMIN_*`. Chrome sin cabeza informa `prefers-color-scheme: light` por defecto. `main` exige 6 checks por nombre; una pierna nueva no es requerida hasta que el owner la agregue.

## Goals / Non-Goals

**Goals:** un panel con tema propio claro y oscuro que no dependa de los presets públicos; navegación agrupada que entra en escritorio sin achicar el padding; objetivos táctiles de 44 px también en las filas; nada de degradados como estado; un Dashboard que pone arriba lo que se usa; un customizador que avisa el contraste antes de guardar. Todo con las pruebas por rol y una auditoría por variante del tema.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — `admin-light` y `admin-dark` como presets en código, sin colores nuevos

`themes/presets/admin.ts` exporta `ADMIN_THEMES = { light, dark }`: `dark` con los colores de `modern-dark` y `light` con los de `modern-light`, los dos con `glassmorphism: false`, `animations: false` y `radius: '12px'`. No figuran en `THEME_PRESETS`, `findPreset` ni `GET /api/admin/themes`, igual que `paper`. Reusar las paletas evita inventar una marca y hereda los derivados AA ya probados; separar el objeto desacopla el panel de los presets públicos (E1). `ThemeProvider` suma `tokens?: ThemeTokens` y `name?: string` (para `data-theme`), que tienen prioridad sobre `presetSlug` y `profileTokens`.

Alternativa descartada: **paletas propias del panel.** Es una decisión de identidad que el owner no tomó; si la quiere, es un cambio de valores en un solo archivo.

### D2 — Preferencia en una cookie del cliente, `Path=/admin`

`admin-theme.ts`: `readAdminThemePreference()` lee `document.cookie` (`admin_theme=light|dark`; cualquier otro valor o la ausencia = «Sistema») y `writeAdminThemePreference(pref)` la escribe con `Path=/admin; SameSite=Strict; Max-Age=31536000` y `Secure` si `location.protocol` es `https:`, o la borra con `Max-Age=0` para «Sistema». `useAdminTheme()` combina la preferencia con `matchMedia('(prefers-color-scheme: dark)')` y escucha sus cambios. Con `Path=/admin` la cookie no viaja a `/api/*` ni a la vista pública. `AdminShell` pasa `documentColorScheme` (F1). El conmutador es un `DropdownMenuRadioGroup` dentro de **Cuenta**.

Alternativas descartadas:
- **`localStorage`.** Prohibido por la P6 y por `CLAUDE.md`.
- **Cookie `httpOnly` escrita por la API.** Obliga a un endpoint nuevo para una preferencia de presentación que el servidor no usa.
- **`?panelTheme=` en la URL.** La P6 eligió cookie; un parámetro más en cada enlace del panel no aporta.

### D3 — Barra lateral agrupada desde `lg`, colapsable

`admin-nav.ts` define el árbol: Dashboard; **Contenido** (Portada, Experiencias, Skills, Formación, Proyectos); **Distribución** (Perfiles curados, Postulaciones); **Calidad** (Revisión); **Sistema** (Cuenta, que lleva a `/admin/cuenta`, desde donde se llega a Integraciones como hoy). Cada grupo es un `<ul>` con un encabezado visible (`h2` oculto en el modo íconos). `AdminLayout` pasa a dos columnas desde `lg`: `<nav aria-label="Secciones">` fija a la izquierda y la columna de contenido con un solo ancho (`max-w-6xl`, también para el encabezado). El activo lleva `aria-current="page"` (lo pone `NavLink`), una barra de 3 px a la izquierda en `--t-accent-ink` y `font-semibold`; con colores forzados, la barra es un borde. El botón «Contraer barra» / «Expandir barra» (`aria-expanded`) alterna el modo íconos y lo guarda en la cookie `admin_nav=icons` (mismas reglas que D2); en ese modo cada enlace es un `IconButton`-like con tooltip y el mismo nombre accesible, y el contador de Revisión sigue en el nombre. Por debajo de `lg`, el `Sheet` muestra el mismo árbol.

Alternativas descartadas:
- **Seguir con la barra horizontal.** Nueve ítems solo entran desde `xl` y con padding reducido; los grupos no caben.
- **Recordar el colapso solo en memoria.** Se pierde en cada recarga; la cookie es el mismo mecanismo que el tema y no agrega superficie.

### D4 — `--t-control-h-sm` para los tamaños compactos

`theme.css`: `--t-control-h-sm: 2rem` y `--t-control-h-xs: 1.5rem`, los dos en `2.75rem` dentro de `@media screen and (pointer: coarse)`. `sm` e `icon-sm` usan `min-h-(--t-control-h-sm)` (y `min-w` en `icon-sm`); `xs` e `icon-xs`, `min-h-(--t-control-h-xs)` (y `min-w` en `icon-xs`); `Select` `sm`, igual que `sm`. `--t-control-h-xs` es un detalle de implementación del mismo token y no una pieza nueva del re-look. En escritorio no cambia nada (32 y 24 px); en táctil todos llegan a 44 px. Antes de fusionar se mide Perfiles y Postulaciones a 375 px (filas con «Más», Editar y el switch) y se revisa que no desborden.

### D5 — Sin degradados como estado, en todo `src/`

El tag activo del constructor pasa a `bg-brand-tint border-border-strong` con `Check` (ya tiene `aria-pressed`). `KpiTile` y las barras usan `text-text`/`bg-brand` sólidos con `tabular-nums`. Se borra `@utility text-gradient` de `theme.css`. `gradient-usage.spec.ts` (de la F3) pasa a recorrer todo `src/` y a prohibir también `bg-brand-gradient`, salvo en `LoginPage.tsx` y `AccessTokenForm.tsx` (ícono de marca decorativo). Las transiciones del panel usan `duration-150` o menos y `motion-reduce:transition-none`; un test estático lo verifica en `features/backoffice`.

### D6 — Dashboard: avisos, «Para hacer hoy», KPI y tablas que importan arriba

Orden nuevo bajo el encabezado:
1. **Avisos**: una sola región «Avisos» que agrupa `ApplicationsStrip`, `IntegrationsNotice` y `AiUsageNotice` (cada una conserva su texto y su condición; si ninguna aplica, la región no se renderiza).
2. **Para hacer hoy**: una línea con los conteos de «para hoy» y «estancadas» de `filterFollowUp` (change 9) sobre `useApplications`, con enlaces a `/admin/postulaciones?seguimiento=hoy` y `?seguimiento=estancadas`; sin postulaciones activas, no aparece.
3. **KPI** (`KpiTile`): «Visitas en el rango» (con la comparación del change 12), «Perfiles vistos» (sin perfil elegido) y «Visitas atribuidas» (suma de `byShareLink`), que reemplaza a «Idiomas»; el desglose por idioma no se pierde (punto 5).
4. **Por enlace** y **Por portal**, juntas en una grilla de dos columnas desde `lg`, con la tabla de la F3.
5. **Visitas por día** y **Por perfil** (con `RankBar`: barra en `--t-accent-tint` y la cifra como texto).
6. **Detalle**: **Por origen**, **Por idioma** y **Por tipo**, visibles en una grilla de tres columnas desde `lg`, cada una con sus líneas explicativas obligatorias.
7. **«¿Cómo se cuenta?»**: un `<details>` con la explicación ampliada (personas, tus visitas, bots, referrer y portales).

Con un rango de más de 45 días, **Visitas por día** agrupa por semana ISO (lunes a domingo, la primera y la última parciales) con el rótulo «Semana del 2 nov»; el `aria-label` de cada barra dice la semana y la cantidad, y el encabezado pasa a «Visitas por semana».

Alternativa descartada: **origen, idioma y tipo en pestañas**, como sugiere la § 4.2. Esconde datos que el requisito «Panel de visitas» (modificado por el change 12) y TC-18/TC-39 esperan ver sin interacción; el bloque «Detalle» logra la jerarquía sin ocultarlos.

### D7 — Postulaciones apilable, sin región

La tabla de Postulaciones usa `caption` oculto («Postulaciones») y `stackBelow`, sin `stickyHeader` (es una lista larga que ya se filtra) y **sin** `regionLabel`: sus filas tienen botones y menús, así que no es una región desplazable sin elementos enfocables, y el escenario «Tablas con controles sin cambios» de `web-accessibility` sigue valiendo. La § 4.2 menciona `regionLabel`; no hace falta y contradiría ese escenario.

### D8 — Customizador: contraste en vivo y controles alineados

Junto a cada color, una `StatusBadge` (change 2) con la razón y el veredicto contra su pareja crítica, calculados con `themes/contrast.ts` sobre los tokens del borrador:
- **Texto** y **Texto tenue**: el mínimo contra `bg` y `card` (≥ 4,5:1 → «AA», ícono `CheckCircle2`, tono `success`; si no, «Bajo», `AlertTriangle`, tono `danger`).
- **Acento** y **Acento 2**: el mínimo contra `bg`, `bgSoft` y `card`; por debajo de 4,5:1 dice «Se ajusta en texto» (tono `muted`), porque el sitio usa el derivado `*-ink`.
- **Borde**: contra `bg`, informativo («Decorativo; los campos usan un borde más fuerte»).
- **Fondo**, **Fondo suave** y **Tarjeta**: sin insignia (son la otra mitad de las parejas).

No bloquea el guardado: los derivados ya garantizan AA en el sitio y la insignia explica por qué un color cambia de tono. `themes/fonts.ts` exporta `THEME_FONT_FAMILIES` (`Inter`, las de Google y `Georgia`) y el customizador la usa. El radio pasa a un `Select` con `0`, `0.25rem`, `0.5rem`, `0.75rem`, `1rem` y `1.5rem`; si el valor guardado no está en la lista (hoy, `16px` en los presets), se agrega como primera opción «Actual: 16px» y se conserva hasta que el owner elija otra. Cada `ColorField` asocia su `Label` al campo hex con `htmlFor`.

### D9 — `a11y:check` por variante del tema

- `A11Y_CHECK_PANEL_THEME` (`dark` por defecto, o `light`) pone la cookie `admin_theme` con `page.setCookie` antes de la primera página del panel; `A11Y_CHECK_SCOPE=admin` salta las entradas públicas (la matriz de presets ya la cubren las otras piernas).
- Entradas nuevas: `admin-tema-claro` (comprueba que `data-theme` del shell es `admin-light` con la cookie `light`), `admin-nav-colapsada` (modo íconos con tooltips al foco), `admin-customizador-contraste` (`?tab=diseno` con las insignias) y `admin-postulaciones-movil` (tabla apilada a 375 px).
- La medición de objetivos táctiles de la F2 se extiende a las entradas del panel en móvil para `[data-slot="button"]`, `[data-slot="select-trigger"]` e `[data-slot="input"]`; checkboxes y switches quedan fuera (WCAG 2.5.8 los cubre por espaciado y axe lo mide).
- La medición de contorno de la F1 y axe corren igual en las dos variantes.

### D10 — Una pierna nueva en `web-quality`

La matriz pasa a `[a11y, a11y-example, a11y-admin-light, lighthouse]`. `a11y-admin-light` siembra los datos de ejemplo (como `a11y-example`), usa `A11Y_CHECK_PROFILE=ejemplo-backend`, `A11Y_CHECK_PANEL_THEME=light` y `A11Y_CHECK_SCOPE=admin`. `a11y` y `a11y-example` declaran `A11Y_CHECK_PANEL_THEME=dark`. Así hay una pierna por variante sin duplicar la matriz pública: el oscuro lo auditan las dos piernas existentes (los dos juegos de datos) y el claro la nueva. Suma unos 6 min de runner y ninguno de tiempo de pared. Que el check nuevo sea requerido en `main` es una configuración de GitHub que decide el owner (pregunta 1).

### D11 — Solo frontend y CI

Nada toca el backend: la preferencia es del cliente y el panel no tiene contrato nuevo. El workflow cambia solo en el job `web-quality`.

### D12 — Manual: TC-70 y todas las capturas del panel

**TC-70 — Tema del panel y barra lateral**: «Sistema» sigue al sistema operativo, Claro y Oscuro se guardan en la cookie `admin_theme` (DevTools → Application → Cookies, con `Path=/admin`) y no en Local Storage; la barra lateral con grupos y el activo marcado; contraer y recargar; Integraciones desde Cuenta; el Dashboard con avisos, «Para hacer hoy», KPI y **Por enlace** arriba; 90 días por semana; las insignias del customizador con un texto ilegible; Postulaciones apilada a 375 px. Capturas nuevas `tc70-panel-claro` y `tc70-contraste-customizador`. `manual:capture` fija la cookie `admin_theme=dark` para las demás y se regeneran **todas** las del panel (cambia el shell); se revisan los topes (150 KB por imagen, 8 MB en total). Se actualizan §1 (mapa con los grupos), B1 (login con el tema del panel), B2 (Dashboard), B11 (customizador), B14 (Cuenta con el tema) y B15 (Postulaciones en el teléfono).

## Risks / Trade-offs

- **Los 44 px desbordan las filas a 375 px** (§ 6 de la propuesta del backoffice) → medición táctil del panel en `a11y:check`, revisión de Perfiles y Postulaciones a 375 px antes de fusionar y la tabla apilada.
- **Regenerar ~50 capturas puede pasar el tope de 8 MB** → se mide el total; si se pasa, se baja la calidad JPEG en `capture-manual.mjs` antes de pensar en subir el tope.
- **El check nuevo no es requerido** hasta que el owner lo agregue → pregunta 1; mientras tanto, una falla igual pone el workflow en rojo.
- **Chrome sin cabeza informa tema claro** → las piernas existentes fijan `A11Y_CHECK_PANEL_THEME=dark` de forma explícita para no cambiar en silencio lo que auditan.
- **El valor de radio guardado en px** → se conserva como «Actual»; no se migra nada.
- **Conflictos de merge con `ProfileBuilderPage`, `DashboardPage` y el manual** → el change sale después de F3 y se revisa `main` antes de empezar.

## Migration Plan

Sin migración de datos. La cookie es nueva y opcional: sin ella el panel sigue al sistema. Volver atrás es revertir el PR (la cookie queda inerte).

## Open Questions

1. **¿Se agrega `Frontend · accesibilidad y Lighthouse (a11y-admin-light)` a los checks requeridos de `main`?** [no bloqueante] Opciones: A) sí, al fusionar este change; B) no, queda informativa. Recomiendo **A**: es la única que audita el panel claro. Es un ajuste en la configuración de GitHub que hace el owner.
2. **¿Se recuerda el colapso de la barra en cookie (`admin_nav`) o solo en memoria?** [no bloqueante] Recomiendo la cookie (D3), con las mismas reglas que la del tema; si el owner prefiere no sumar una segunda cookie, el modo íconos se pierde al recargar y no cambia nada más.
