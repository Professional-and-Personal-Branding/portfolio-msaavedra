## ADDED Requirements

### Requirement: Hero y cifras sin texto con degradado
El h1 del hero SHALL pintarse en el color de texto del tema, con una línea decorativa de acento debajo del headline, y el brillo SHALL quedar solo en el botón de contacto. Las cifras de estadísticas y presencia y el 404 SHALL usar color sólido con cifras tabulares. La vista pública MUST NOT usar `text-gradient`, `bg-clip-text` ni `text-transparent`, y un test estático SHALL hacerlo cumplir.

#### Scenario: Hero
- **WHEN** se abre `/tech-lead-dotnet`
- **THEN** el h1 tiene color de texto sólido, sin `background-clip: text`, y la línea de acento está oculta a los lectores de pantalla

#### Scenario: Regla estática
- **WHEN** `Stats.tsx` vuelve a usar `text-gradient`
- **THEN** el test de degradados de la vista pública falla señalando esa línea

### Requirement: Tarjetas de las secciones como contenedor
Las tarjetas de Experiencia, Proyectos, Repositorios y Certificaciones SHALL adaptar su disposición interna a su propio ancho (container queries), no al del viewport. Al pasar el puntero SHALL cambiar solo el borde, sin mover el texto. Con un enlace interno enfocado, el borde de la tarjeta SHALL resaltarse sin agregar un segundo indicador de foco.

#### Scenario: Layout sidebar en escritorio
- **WHEN** se abre `/ejemplo-backend?layout=sidebar` a 1280 px y una tarjeta de proyecto mide menos de 28rem
- **THEN** la tarjeta usa su disposición de una columna aunque el viewport sea ancho

#### Scenario: Puntero sobre una experiencia
- **WHEN** se pasa el puntero sobre una experiencia de la línea de tiempo
- **THEN** cambia el color del borde y el elemento no tiene `transform` ni barra con degradado

### Requirement: Insignias y chips en mono sobre el tinte
Las insignias informativas y los chips de la vista pública SHALL usar la familia mono del tema a 0,75rem con cifras tabulares. Las insignias informativas SHALL pintarse sobre `--t-accent-tint` con texto `--t-accent-ink`; las de estado («Actual») SHALL conservar su color de estado y sumar un ícono.

#### Scenario: Insignia de educación
- **WHEN** la sección de educación muestra una insignia
- **THEN** usa la familia de `--t-font-mono`, fondo `--t-accent-tint` y texto `--t-accent-ink`, con un ícono decorativo

#### Scenario: Chips de tecnologías
- **WHEN** se renderiza una experiencia con tecnologías
- **THEN** cada chip usa la familia de `--t-font-mono` y 12 px o más con escala `default`
