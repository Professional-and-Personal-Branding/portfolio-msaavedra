## MODIFIED Requirements

### Requirement: La auditoría ve el diálogo de traducción
Contra una API con la IA en `fake`, `a11y:check` SHALL auditar en móvil y escritorio `admin-builder-traduccion`: el diálogo de traducción abierto con propuestas a la vista, al menos un empate y un aviso del juez. Contra una API con la IA apagada o con otro proveedor, SHALL omitir la entrada, decirlo en la salida y no fallar, salvo con `A11Y_CHECK_SCOPE=ia`, donde SHALL salir con 1. Al terminar SHALL dejar el contenido como estaba.

#### Scenario: Diálogo auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción, una base descartable sembrada con el ejemplo y la API con `AI_ENABLED=true` y `AI_PROVIDER=fake`
- **THEN** el reporte incluye `admin-builder-traduccion` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: IA apagada
- **WHEN** se corre `a11y:check` contra una API sin variables `AI_*`
- **THEN** la salida dice «admin-builder-traduccion omitida» y el código de salida no cambia por esa entrada

#### Scenario: Teclado en el diálogo
- **WHEN** se recorre el diálogo con Tab y flechas
- **THEN** el foco queda atrapado en el diálogo, las flechas cambian la muestra elegida en un empate y Escape lo cierra devolviendo el foco a **Proponer traducción**

#### Scenario: Alcance ia sin la IA en fake
- **WHEN** se corre `a11y:check` con `A11Y_CHECK_SCOPE=ia` contra una API con la IA apagada
- **THEN** la salida dice que la IA no está encendida con el proveedor fake, no se audita ninguna entrada del panel y sale con código 1

## ADDED Requirements

### Requirement: El CI audita la IA con el proveedor fake
El job `web-quality` SHALL tener una pierna `a11y-ai` que arranque la API con `NODE_ENV=development`, `AI_ENABLED=true` y `AI_PROVIDER=fake`, sin `ANTHROPIC_API_KEY` ni `AI_EVAL_API_KEY`, sobre una base descartable con `seed:example`, y corra `a11y:check` con `A11Y_CHECK_SCOPE=ia`. Las demás piernas SHALL seguir con `NODE_ENV=production` y la IA apagada.

#### Scenario: Pierna en verde
- **WHEN** corre el job `web-quality` en un PR sin cambios en la IA
- **THEN** la pierna `a11y-ai` audita `admin-builder-traduccion` y `admin-integraciones` en los dos viewports y termina con 0 violaciones `serious` y 0 `critical`

#### Scenario: Una clave en la pierna
- **WHEN** la pierna `a11y-ai` tiene `ANTHROPIC_API_KEY` o `AI_EVAL_API_KEY` con valor
- **THEN** el paso de arranque de la API falla antes de levantarla

#### Scenario: Las demás piernas siguen sin IA
- **WHEN** corren las piernas `a11y`, `a11y-example` y `a11y-admin-light`
- **THEN** la API arranca con `NODE_ENV=production`, sin variables `AI_*`, y `admin-builder-traduccion` se informa como omitida sin cambiar el código de salida
