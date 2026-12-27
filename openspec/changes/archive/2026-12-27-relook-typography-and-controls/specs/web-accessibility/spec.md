## ADDED Requirements

### Requirement: Texto de 0,75rem o más sin tamaños en px
Ningún texto de la vista pública ni del panel SHALL medir menos de 0,75rem a escala `default`. Los `.tsx` de producción de `frontend/src` MUST NOT usar tamaños de texto arbitrarios en `px`, ni en `rem` por debajo de 0,75; las unidades `pt` solo SHALL aparecer en la hoja imprimible. Un test estático SHALL hacer cumplir la regla.

#### Scenario: Regla estática
- **WHEN** una línea de `ProfileMenu.tsx` vuelve a usar `text-[10px]`
- **THEN** el test de uso de la escala tipográfica falla señalando esa línea

#### Scenario: Hoja imprimible
- **WHEN** `PrintableSheet.tsx` usa `text-[18pt]`
- **THEN** el test no la señala

#### Scenario: Rótulos del menú de perfiles
- **WHEN** se abre el menú de perfiles de la home
- **THEN** los rótulos de grupo y el `techFocus` de cada perfil miden 12 px o más con escala `default`

### Requirement: Objetivos táctiles de 44 px en la vista pública
En pantallas táctiles, los controles de la barra superior y del hero de la vista pública SHALL medir 44 × 44 px o más. `a11y:check` SHALL medirlo en las páginas públicas en el viewport móvil y salir con 1 si un control visible de esas zonas queda por debajo, con su nombre y su tamaño en el reporte.

#### Scenario: Home en móvil
- **WHEN** se corre `a11y:check` contra la imagen de producción y una base descartable
- **THEN** en `home` móvil los disparadores de tema, layout y menú miden 44 × 44 px o más y el reporte no lista problemas de tamaño

#### Scenario: Control chico
- **WHEN** un disparador de la barra pública vuelve a `size="icon-sm"`
- **THEN** `a11y:check` lo informa con su tamaño y sale con código 1
