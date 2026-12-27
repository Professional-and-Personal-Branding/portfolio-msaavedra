## MODIFIED Requirements

### Requirement: Serie diaria legible
La serie `byDay` SHALL representarse como un gráfico de barras con color sólido del tema del panel, en el que cada barra expone su fecha y su cantidad como texto alternativo o `title`. Con un rango de más de 45 días SHALL agrupar por semana (lunes a domingo, con la primera y la última parciales), titularse «Visitas por semana» y exponer en cada barra la semana y su suma.

#### Scenario: Serie
- **WHEN** `byDay` trae tres días con 1, 5 y 2 visitas
- **THEN** hay tres barras, la del día con 5 es la más alta y cada una expone su fecha y su cantidad como texto

#### Scenario: Rango de 90 días
- **WHEN** se elige «Últimos 90 días» y `byDay` trae visitas el lunes 2 y el miércoles 4 de noviembre de 2026
- **THEN** el gráfico se titula «Visitas por semana» y una sola barra, «Semana del 2 nov», expone la suma de las dos

## ADDED Requirements

### Requirement: Jerarquía del Dashboard
El Dashboard SHALL mostrar, en este orden: una sola región «Avisos» con los avisos de postulaciones, integraciones e IA que apliquen; «Para hacer hoy» con los conteos de seguimiento y enlaces a Postulaciones; indicadores sólidos (visitas, perfiles vistos y «Visitas atribuidas» en lugar de «Idiomas»); **Por enlace** y **Por portal**; la serie y **Por perfil**; y un bloque «Detalle» con origen, idioma y tipo, visibles.

#### Scenario: Orden de las secciones
- **WHEN** se abre `/admin` con visitas atribuidas y una postulación para hoy
- **THEN** los encabezados aparecen en el orden «Avisos», «Para hacer hoy», los indicadores, «Por enlace», «Por portal», la serie, «Por perfil» y «Detalle»

#### Scenario: Visitas atribuidas
- **WHEN** la API devuelve `total: 10` y `byShareLink` con 4 y 2
- **THEN** el indicador «Visitas atribuidas» muestra 6 y no hay un indicador «Idiomas»

#### Scenario: Sin avisos ni pendientes
- **WHEN** no hay avisos que mostrar ni postulaciones activas
- **THEN** no se renderizan la región «Avisos» ni «Para hacer hoy»

#### Scenario: Cómo se cuenta
- **WHEN** se abre «¿Cómo se cuenta?»
- **THEN** se ve la explicación de personas, visitas propias, bots, referrer y portales, y las líneas explicativas de cada tabla siguen visibles sin abrirlo
