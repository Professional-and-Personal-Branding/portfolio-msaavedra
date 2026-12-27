## ADDED Requirements

### Requirement: Contraste en vivo en el customizador
Junto a **Texto**, **Texto tenue**, **Acento**, **Acento 2** y **Borde**, el customizador SHALL mostrar una insignia con ícono, texto y la razón de contraste contra su pareja crítica, recalculada con cada cambio del borrador con `themes/contrast.ts` y sin ir a la red. Una razón baja SHALL avisarse sin impedir el guardado; en los acentos SHALL explicar que el texto usa un tono ajustado.

#### Scenario: Texto ilegible
- **WHEN** se elige `#1f2937` como **Texto** sobre `modern-dark`
- **THEN** la insignia de **Texto** dice «Bajo» con su razón y un ícono de advertencia, y **Guardar** sigue habilitado

#### Scenario: Acento oscuro
- **WHEN** se elige `#5B2C87` como **Acento** sobre `modern-dark`
- **THEN** la insignia del acento dice «Se ajusta en texto» con su razón

#### Scenario: Sin peticiones
- **WHEN** se cambian varios colores seguidos
- **THEN** las insignias se actualizan y no se produce ninguna petición HTTP

### Requirement: Fuentes, radio y etiquetas alineados con el tema
Las fuentes del customizador SHALL salir de la lista que exporta `themes/fonts.ts`. El radio SHALL elegirse en un `Select` con valores en rem y, si el valor guardado no está en la lista, SHALL ofrecerse como «Actual: <valor>» y conservarse hasta que se elija otro. La etiqueta de cada color SHALL estar asociada a su campo con `htmlFor`.

#### Scenario: Fuentes disponibles
- **WHEN** se abre el selector «Fuente del cuerpo»
- **THEN** lista Inter, las familias de Google que carga `themes/fonts.ts` (Lora y Merriweather incluidas) y Georgia

#### Scenario: Radio guardado en px
- **WHEN** se abre **Diseño** de un perfil con `layout.radius: "16px"`
- **THEN** el selector de radio muestra «Actual: 16px» y guardar sin tocarlo no cambia `themeOverrides`

#### Scenario: Etiqueta asociada
- **WHEN** se busca el campo hexadecimal por la etiqueta «Acento»
- **THEN** `getByLabelText` encuentra un único campo
