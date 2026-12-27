## ADDED Requirements

### Requirement: La auditoría ve el diálogo de traducción
Contra una API con la IA en `fake`, `a11y:check` SHALL auditar en móvil y escritorio `admin-builder-traduccion`: el diálogo de traducción abierto con propuestas a la vista, al menos un empate y un aviso del juez. Contra una API con la IA apagada o con otro proveedor, SHALL omitir la entrada, decirlo en la salida y no fallar. Al terminar SHALL dejar el contenido como estaba.

#### Scenario: Diálogo auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción, una base descartable sembrada con el ejemplo y la API con `AI_ENABLED=true` y `AI_PROVIDER=fake`
- **THEN** el reporte incluye `admin-builder-traduccion` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: IA apagada
- **WHEN** se corre `a11y:check` contra una API sin variables `AI_*`
- **THEN** la salida dice «admin-builder-traduccion omitida» y el código de salida no cambia por esa entrada

#### Scenario: Teclado en el diálogo
- **WHEN** se recorre el diálogo con Tab y flechas
- **THEN** el foco queda atrapado en el diálogo, las flechas cambian la muestra elegida en un empate y Escape lo cierra devolviendo el foco a **Proponer traducción**
