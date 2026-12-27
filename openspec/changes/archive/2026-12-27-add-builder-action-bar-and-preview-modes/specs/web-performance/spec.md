## ADDED Requirements

### Requirement: Los modos de la vista previa no tocan el arranque público
El marco móvil, la página de impresión, el selector de modos y el atajo de guardado SHALL vivir en el chunk del panel. El arranque público SHALL seguir siendo un solo JS de módulo sin `modulepreload`, y su gzip SHALL crecer menos de 0,5 KB respecto de la rama base, que es lo que suma la prop `presentation` de `PrintableSheet`.

#### Scenario: Presupuesto
- **WHEN** se corre `npm run build && npm run perf:budget` en la rama del change
- **THEN** sale con código 0, con un solo JS de módulo, sin `modulepreload` y con el gzip del arranque menos de 0,5 KB por encima del de la rama base

#### Scenario: Sin código del panel en el arranque
- **WHEN** se busca en los scripts del arranque de `dist/index.html` el texto «Vista previa en móvil» o «Fin de la página 1»
- **THEN** no aparece en ninguno
