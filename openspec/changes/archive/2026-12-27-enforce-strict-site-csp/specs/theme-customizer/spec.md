## MODIFIED Requirements

### Requirement: Fuentes, radio y etiquetas alineados con el tema
Las fuentes del customizador SHALL salir de la lista que exporta `themes/fonts.ts`. El radio SHALL elegirse en un `Select` con valores en rem y, si el valor guardado no está en la lista, SHALL ofrecerse como «Actual: <valor>» y conservarse hasta que se elija otro. La etiqueta de cada color SHALL estar asociada a su campo con `htmlFor`.

#### Scenario: Fuentes disponibles
- **WHEN** se abre el selector «Fuente del cuerpo»
- **THEN** lista Inter, las familias alojadas en el sitio que carga `themes/fonts.ts` (Lora y Merriweather incluidas) y Georgia

#### Scenario: Radio guardado en px
- **WHEN** se abre **Diseño** de un perfil con `layout.radius: "16px"`
- **THEN** el selector de radio muestra «Actual: 16px» y guardar sin tocarlo no cambia `themeOverrides`

#### Scenario: Etiqueta asociada
- **WHEN** se busca el campo hexadecimal por la etiqueta «Acento»
- **THEN** `getByLabelText` encuentra un único campo
