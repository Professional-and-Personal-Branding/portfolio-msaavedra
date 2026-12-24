## ADDED Requirements

### Requirement: La hoja en pantalla para la vista previa del panel
`PrintableSheet` SHALL aceptar `presentation: 'screen'` para la vista previa del panel: visible en pantalla, sin `aria-hidden`, sin `data-print-sheet` y con `data-print-preview`, con el mismo modelo, orden, límites, paleta de papel y tipografía. Sin la prop, o con `'print'`, el render MUST NOT cambiar. Las vistas públicas MUST NOT usar `'screen'`.

#### Scenario: Presentación por defecto
- **WHEN** se renderiza la hoja de un perfil sin `presentation`
- **THEN** la raíz tiene `data-print-sheet`, `aria-hidden="true"` y la clase `hidden`, como antes de este cambio

#### Scenario: Presentación de pantalla
- **WHEN** se renderiza la misma hoja con `presentation="screen"`
- **THEN** la raíz tiene `data-print-preview`, no tiene `data-print-sheet` ni `aria-hidden`, está visible y su texto es igual al de la presentación por defecto

#### Scenario: Sin motion en pantalla
- **WHEN** se renderiza la hoja con `presentation="screen"` en un test
- **THEN** no contiene ningún elemento con `data-motion`

#### Scenario: Una sola hoja en la vista pública
- **WHEN** se abre `/ejemplo-backend`
- **THEN** el DOM tiene un solo `[data-print-sheet]` y ningún `[data-print-preview]`
