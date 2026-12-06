# Reportes de infraestructura y liquidación · Diego Mirabal

## REP-07 · Monitoreo de vías e infraestructura crítica

M-09 habilita la consulta para administrador y ente público. La ruta Angular /reportes/monitoreo-vias consume GET /api/reportes/monitoreo-infraestructura. Acepta inicio y fin inclusivos, estado (activo o preliminar), severidad (critica, media o baja) e idMunicipio opcionales. El municipio limita los hitos y conserva las vías. La respuesta contiene codigoReporte, generadoEn, generador, filtros, kpis, grupos y recurrencia. Cada grupo contiene severidad y elementos con tipo, id, elemento y reportes. Cada reporte contiene numeroReporte, estado, fechaDeteccion, fechaEstimadaResolucion, diasActivo y fechaProrroga. Cada fila de recurrencia contiene tipo, id, elemento, critica, media, baja y total. Los KPIs contienen totalReportes, critica, media y baja.

Las dos tablas y el PDF se generan desde una misma respuesta. La severidad ordena los grupos y los días activos ordenan los reportes de cada elemento. Los IDs de hito y vía pertenecen a dominios distintos. Un rango invertido devuelve 400. Una consulta vacía devuelve totales en cero. La semilla debe producir 11 abiertos (3 críticos, 5 medios, 3 bajos) y dos incidencias para la vía 5.

## Defensa y pruebas de REP-07

Diego Mirabal desarrolló la consulta parametrizada de monitoreo en PostgreSQL, su endpoint de lectura en NestJS con TypeORM, la vista Angular con Tailwind y la exportación mediante el servicio institucional de jsPDF y AutoTable.

La consulta selecciona incidencias abiertas en una CTE. Los LEFT JOIN conservan tanto vías como hitos. CASE elige el nombre de la vía o concatena hito, parroquia y municipio. GROUP BY organiza los reportes por severidad y elemento. COUNT con FILTER calcula la recurrencia por severidad sobre los mismos registros. PostgreSQL conserva el orden dentro de cada grupo con ORDER BY en jsonb_agg.

Con la semilla de develop 3fb5ceb se verificaron 7 activos y 4 preliminares. La vía SEN-SABAS-NIEVES tiene un caso crítico y uno medio. Con inicio y fin 10/10/2026 aparece solo el reporte 4 y su prórroga del 20/12/2026. La pantalla y el PDF muestran el mismo resultado. Un guía recibe HTTP 403 y una consulta sin sesión recibe HTTP 401.

## REP-08 · Afluencia turística e impacto patrimonial

M-10 permite al ente público consultar GET /api/reportes/impacto-patrimonial desde /reportes/impacto-patrimonial. Los filtros opcionales son inicio, fin (fechas inclusivas), idEstado, idMunicipio, idHito y franja (06-08 a 20-22 en bloques de dos horas). Cada paso validado cuenta una visita en su franja según hora_paso. El período se aplica a fecha_paso. El horario representado es de 06:00 inclusive hasta 22:00 exclusive.

El contrato devuelve codigoReporte, generadoEn, generador, filtros, franjas, kpis {visitas, municipios, hitos, franjasPico}, municipios y totalGeneral. Cada municipio tiene idMunicipio, municipio, idEstado, estado, hitos y subtotal. Cada hito contiene idHito, hito, parroquia, porFranja y total. Los totales tienen porFranja (ocho números) y total. Orden municipal y dentro de cada municipio por visitas descendentes. Empates de máximos positivos en negrita en pantalla. El PDF usa el exportador compartido y marca las celdas máximas con asterisco y leyenda. Sin visitas las ocho columnas suman cero y no hay pico.

### Contribución individual y defensa de REP-08

Diego Mirabal desarrolló el reporte de afluencia turística para el ente público. La consulta de PostgreSQL relaciona cada paso validado con su hito, parroquia, municipio y estado. La columna fecha_paso determina el período y hora_paso determina la franja. El backend NestJS expone la matriz mediante TypeORM. Angular presenta los indicadores y subtotales y exporta los datos visibles con jsPDF y AutoTable.

Para la defensa, un paso de las 10:00 cuenta en 10–12. En PostgreSQL, COUNT con FILTER cuenta cada franja. GROUPING SETS calcula en la misma consulta el detalle por hito, el subtotal por municipio y el total general. La suma de los hitos da el subtotal municipal y la suma de los subtotales da el total general. Con la semilla de fd42280 se esperan 42 visitas en 9 municipios y 19 hitos. La franja 10–12 concentra 22 visitas. Con inicio y fin el 14/03/2026 deben aparecer 3 visitas, una en 08–10 y dos en 10–12.

El campo «Generado por» identifica la cuenta que consultó el informe. La matriz de trazabilidad documenta al responsable de implementar el módulo.

## Alcance de REP-09

REP-09 corresponde a la liquidación de canjes por mes y servicio del guía o comercio de sesión.
