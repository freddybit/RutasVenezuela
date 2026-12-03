# Spec 14: Reportes Operativos de Pasaporte, Cobertura de Rutas y Afluencia 3D (`REP-01`, `REP-02`, `REP-03`)

- **Estado:** Completada
- **Rama Gitflow:** `feature/14-reportes-pasaporte-y-rutas` *(nace de `develop`, `b0bd189`)*
- **Requisitos cubiertos:** `REP-01` (Expediente del Visitante, Accesibilidad y Pasaporte), `REP-02` (Auditoría de Rutas, Cobertura y Progreso de Circuitos), `REP-03` (Catálogo Geográfico 3D y Afluencia de Hitos Patrimoniales), cumplimiento integral de `D-23` (reportes nativos integrados en Angular con exportación a PDF sin servidor externo)
- **Mockups / Diseño:** `docs/design/pantallas/reportes-pasaporte-y-rutas.md`, `docs/design/sistema-de-diseno.md` y definiciones de `[REP-01]`…`[REP-03]` (`docs/RutasVenezuela_Grupo6.pdf`)
- **Responsable(s):** Gabriel Bracho

---

## 1. Objetivo y Alcance

### En alcance
Implementar los tres reportes asignados a Gabriel Bracho de forma nativa dentro de la UI de Angular con generación de PDF en cliente (`D-23`) alimentada por endpoints de solo lectura sobre PostgreSQL/Supabase:

1. **`[REP-01]` Expediente del Visitante, Accesibilidad y Pasaporte:**
   - **Roles:** `visitante` (siempre su propio expediente `req.usuario.id`) y `administrador` (selector para consultar cualquier visitante del padrón).
   - **Contenido:** ficha médica y de accesibilidad del visitante (`cedulaPasaporte`, `nombres`, `apellidos`, `paisOrigen`, `idiomaNativo`, `telefonoEmergencia`, `grupoSanguineo`, `especificacionesAccesibilidad`, `estadoCuenta`), resumen de pasaporte y rango (`codigoPasaporte`, `fechaApertura`, `estadoPasaporte`, `rangoActual`, `totalSellosValidos`, `totalMedallasObtenidas`, `totalRutasCompletadas`), vitrina de medallas obtenidas con fechas y bitácora cronológica de sellos con coordenadas 3D completas (`latitud`, `longitud`, `elevacionSobreNivelMar`, `alturaDentroEstructura`), filtrable por rango `desde`/`hasta` y validez (`soloValidos`).

2. **`[REP-02]` Auditoría de Rutas, Cobertura y Progreso de Circuitos:**
   - **Roles:** `visitante`, `guia`, `administrador` y `ente_publico`.
   - **Contenido:** resumen estadístico (`totalRutas`, `rutasCompletadas`, `promedioCobertura`) y auditoría de circuitos filtrable por `idEstado`, `idMunicipio`, `categoria`, `dificultad`, `tipo` (`fija`/`dinamica`) e `idVisitante` (en `visitante` siempre forzado a `req.usuario.id`; otros roles pueden elegir un visitante para auditar su avance o ver el consolidado global). Cada fila detalla la secuencia unificada ordenada (`conforma ∪ usa`), categorías temáticas, hitos totales vs. sellados, `%` de cobertura y estado del recorrido.

3. **`[REP-03]` Catálogo Geográfico 3D y Afluencia de Hitos Patrimoniales:**
   - **Roles:** `administrador` y `ente_publico`.
   - **Contenido:** totales por estado operativo (`totalHitos`, `disponibles`, `enRestauracion`, `clausurados`, `cerrados`, `totalSellosPresenciales`) y catálogo geográfico 3D filtrable por `idEstado`, `idMunicipio`, `categoria`, `estadoOperativo`, `soloMismaCoordenada` y `competencia` (`'mia'` por defecto para `ente_publico`, `D-20`). Cada fila muestra `latitud`, `longitud`, `elevacion`, `alturaDentroEstructura`, hitos co-ubicados en la misma coordenada horizontal `(latitud, longitud)` (`[M-06]` / Regla #2 del ER) y conteo real de sellos presenciales válidos (`COUNT(paso)` con `validado = TRUE`).

4. **Servicio Compartido de Exportación a PDF (`PdfExportService`):**
   - Servicio reutilizable en `rutas-venezuela-frontend/src/app/core/services/pdf-export.service.ts` basado en **`jspdf` + `jspdf-autotable`**, diseñado para que Freddy (`feature/13`: `REP-04`…`06`) y Diego (`feature/15`: `REP-07`…`09`) también lo reutilicen sin duplicar configuración institucional (Paleta A `#14365D` + `#F2B705`, pie de página `Página X de Y`, metadatos de filtros y fecha de emisión).

### Explícitamente fuera de alcance
- Reportes `REP-04`…`REP-06` (Freddy Fernández, `feature/13`) y `REP-07`…`REP-09` (Diego Mirabal, `feature/15`).
- Servidor externo `jsreport` (reemplazado por `D-23`).

### Decisión propuesta (`D-29`) para registrar en `docs/decisiones.md`
- **Librería cliente de PDF (`jspdf` + `jspdf-autotable`) y módulo `ReportesModule` (`/api/reportes`):**
  - Instalar `jspdf` y `jspdf-autotable` en `rutas-venezuela-frontend/` y exponer `PdfExportService` en `core/services/pdf-export.service.ts` como estándar de exportación PDF para `D-23` (en lugar de `@media print` dependiente del diálogo del navegador), permitiendo descarga directa `.pdf` con cabecera institucional, bloques clave-valor y múltiples tablas auto-paginadas.
  - Centralizar los endpoints JSON agregados de solo lectura bajo `ReportesModule` (`/api/reportes/expediente-visitante`, `/api/reportes/cobertura-rutas`, `/api/reportes/afluencia-hitos`).

---

## 2. Base de Datos y SQL Aplicable

- Solo consultas de lectura (`SELECT` parametrizado con `@Inject(DataSource)`, sin cambios en `sql/*.sql`):
  - `REP-01`: `visitante`, `pasaporte_turistico`, `rango_explorador`, `logro`, `insignia_turistica`, `paso`, `recorrido`, `hito`, `hito_categoria`, `ubicacion_geografica`, `parroquia`, `municipio`, `estado`.
  - `REP-02`: `ruta_turistica`, `municipio`, `estado`, `conforma`, `usa`, `parada_transporte`, `hito`, `hito_categoria`, `paso`, `recorrido`.
  - `REP-03`: `hito`, `hito_categoria`, `ubicacion_geografica`, `parroquia`, `municipio`, `estado`, `competencia`, `paso`.

---

## 3. Contrato de API (`src/modules/reportes/`)

Prefijo `/api`, protegido con `AuthBasicaGuard` + `RolesGuard` + `@Roles(...)`.

1. **`GET /api/reportes/expediente-visitante`** (`REP-01`):
   - **Roles:** `visitante`, `administrador`.
   - **Query Params:** `idVisitante?` (solo `administrador`), `desde?` (`YYYY-MM-DD`), `hasta?` (`YYYY-MM-DD`), `soloValidos?` (`'true' | 'false'`, default `'true'`).
   - **Respuesta `200 OK`:** `{ generadoEn, filtros, expediente, pasaporte, medallasObtenidas[], sellos3D[] }`.

2. **`GET /api/reportes/cobertura-rutas`** (`REP-02`):
   - **Roles:** `visitante`, `guia`, `administrador`, `ente_publico`.
   - **Query Params:** `idEstado?`, `idMunicipio?`, `categoria?`, `dificultad?`, `tipo?` (`'fija' | 'dinamica'`), `idVisitante?` (en `visitante` siempre `req.usuario.id`).
   - **Respuesta `200 OK`:** `{ generadoEn, filtros, visitanteEvaluado, totales, rutas[] }`.

3. **`GET /api/reportes/afluencia-hitos`** (`REP-03`):
   - **Roles:** `ente_publico`, `administrador`.
   - **Query Params:** `idEstado?`, `idMunicipio?`, `categoria?`, `estadoOperativo?`, `soloMismaCoordenada?` (`'true' | 'false'`), `competencia?` (`'mia' | 'todas'`, en `ente_publico` restringible a `'mia'` por defecto).
   - **Respuesta `200 OK`:** `{ generadoEn, filtros, totales, hitos[] }`.

---

## 4. Pantallas Angular (`features/reportes/` y `core/services/pdf-export.service.ts`)

- **`/reportes/expediente` (`rolGuard`: `visitante`, `administrador`)** → `ExpedienteReportePageComponent` (`REP-01` + **Exportar PDF**).
- **`/reportes/cobertura-rutas` (`rolGuard`: `visitante`, `guia`, `administrador`, `ente_publico`)** → `CoberturaRutasReportePageComponent` (`REP-02` + **Exportar PDF**).
- **`/reportes/afluencia` (`rolGuard`: `ente_publico`, `administrador`)** → `AfluenciaHitosReportePageComponent` (`REP-03` + **Exportar PDF**).
- Habilitar en `ShellComponent` (sección `REPORTES` + enlace para `visitante`) y agregar botones de acceso rápido desde `/pasaporte`, `/rutas` y `/hitos`.

---

## 5. Criterios de Aceptación (AI-TDD)

- [x] **CA-01 (`REP-01`):** `GET /api/reportes/expediente-visitante` devuelve datos médicos/accesibilidad, pasaporte, medallas obtenidas y sellos 3D; un visitante no puede consultar el expediente de otro (`403` o forzado a su propia sesión) y el botón **Exportar PDF** descarga el `.pdf`.
- [x] **CA-02 (`REP-02`):** `GET /api/reportes/cobertura-rutas` aplica filtros regionales/temáticos y devuelve secuencia ordenada (`conforma ∪ usa`), hitos sellados, `%` de avance y promedios globales, exportables a PDF.
- [x] **CA-03 (`REP-03`):** `GET /api/reportes/afluencia-hitos` reporta coordenadas 3D, hitos co-ubicados en la misma `(latitud, longitud)` y total de sellos presenciales válidos (`COUNT(paso)` con `validado = TRUE`), respetando filtro de competencia para `ente_publico`, exportable a PDF.
- [x] **CA-04:** `PdfExportService` encapsula el formato institucional RutasVenezuela en cliente con `jspdf` + `jspdf-autotable` y cuenta con prueba unitaria dedicada.
- [x] **CA-05:** Todas las vistas manejan estados de carga, vacío, error (con reintento) y permisos por rol según `AGENTS.md`.
- [x] **CA-06:** `npm run build`, `npm run lint` y `npm test` pasan sin errores en backend y frontend, con smoke test real contra Supabase.
