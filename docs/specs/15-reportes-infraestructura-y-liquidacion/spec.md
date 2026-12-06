# Reportes de infraestructura y liquidación · Diego Mirabal

## REP-07 · Monitoreo de vías e infraestructura crítica

M-09 habilita la consulta para administrador y ente público. La ruta Angular /reportes/monitoreo-vias consume GET /api/reportes/monitoreo-infraestructura. Acepta inicio y fin inclusivos, estado (activo o preliminar), severidad (critica, media o baja) e idMunicipio opcionales. El municipio limita los hitos y conserva las vías. La respuesta contiene codigoReporte, generadoEn, generador, filtros, kpis, grupos y recurrencia. Cada grupo contiene severidad y elementos con tipo, id, elemento y reportes. Cada reporte contiene numeroReporte, estado, fechaDeteccion, fechaEstimadaResolucion, diasActivo y fechaProrroga. Cada fila de recurrencia contiene tipo, id, elemento, critica, media, baja y total. Los KPIs contienen totalReportes, critica, media y baja.

Las dos tablas y el PDF se generan desde una misma respuesta. La severidad ordena los grupos y los días activos ordenan los reportes de cada elemento. Los IDs de hito y vía pertenecen a dominios distintos. Un rango invertido devuelve 400. Una consulta vacía devuelve totales en cero. La semilla debe producir 11 abiertos (3 críticos, 5 medios, 3 bajos) y dos incidencias para la vía 5.

## Siguientes entregas

REP-08 corresponde a la matriz de visitas validadas por municipio, hito y franja para el ente público. REP-09 corresponde a la liquidación de canjes por mes y servicio del guía o comercio de sesión.

## Defensa y pruebas de REP-07

Diego Mirabal desarrolló la consulta parametrizada de monitoreo en PostgreSQL, su endpoint de lectura en NestJS con TypeORM, la vista Angular con Tailwind y la exportación mediante el servicio institucional de jsPDF y AutoTable.

La consulta selecciona incidencias abiertas en una CTE. Los LEFT JOIN conservan tanto vías como hitos. CASE elige el nombre de la vía o concatena hito, parroquia y municipio. GROUP BY organiza los reportes por severidad y elemento. COUNT con FILTER calcula la recurrencia por severidad sobre los mismos registros. PostgreSQL conserva el orden dentro de cada grupo con ORDER BY en jsonb_agg.

Con la semilla de develop 3fb5ceb se verificaron 7 activos y 4 preliminares. La vía SEN-SABAS-NIEVES tiene un caso crítico y uno medio. Con inicio y fin 10/10/2026 aparece solo el reporte 4 y su prórroga del 20/12/2026. La pantalla y el PDF muestran el mismo resultado. Un guía recibe HTTP 403 y una consulta sin sesión recibe HTTP 401.
