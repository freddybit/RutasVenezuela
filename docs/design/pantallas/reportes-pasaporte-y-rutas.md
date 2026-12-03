# Diseño UI · Reportes Pasaporte, Cobertura de Rutas y Afluencia 3D (`/reportes/...`)

Fuente: `docs/specs/14-reportes-pasaporte-y-rutas.md` (`D-23`, `D-29`) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).

---

## 1. Objetivo, roles y navegación

| | |
| --- | --- |
| Objetivo | Renderizar vistas nativas de reportes gerenciales y operativos con filtros en servidor y descarga directa a PDF institucional vía `PdfExportService` (`jspdf` + `jspdf-autotable`). |
| Rutas | `/reportes/expediente` (`REP-01`), `/reportes/cobertura-rutas` (`REP-02`), `/reportes/afluencia` (`REP-03`). |
| Menú lateral (`ShellComponent`) | `REPORTES`: **Expediente y pasaporte** (`/reportes/expediente`, `badge`), **Cobertura de rutas** (`/reportes/cobertura-rutas`, `route`), **Afluencia turística** (`/reportes/afluencia`, `groups`, habilitada según roles autorizados). Accesos rápidos también desde `/pasaporte`, `/rutas` y `/hitos`. |

---

## 2. Estructura visual compartida (`D-23` y `D-29`)

- **Cabecera del reporte:** migas / categoría (`Reportes oficiales · REP-0X`), título, fecha/hora de generación (`font-mono`) y botón primario **`Exportar PDF`** (icono `picture_as_pdf`, deshabilitado mientras carga o si no hay reporte cargado).
- **Barra de filtros en servidor:** tarjeta `bg-surface` con selectores en cascada (`Estado → Municipio`), selects específicos y botón **Aplicar / Limpiar** para refrescar en vivo desde PostgreSQL.
- **Tarjetas KPI:** grilla responsiva (`grid-cols-2 lg:grid-cols-4`) con cifras en `font-mono text-2xl font-bold text-primary`.
- **Bloques y tablas limpias de reporte:** optimizadas para lectura ejecutiva y alineadas 1:1 con las columnas exportadas en el documento `.pdf`.

---

## 3. Detalle por Vista

1. **`ExpedienteReportePageComponent` (`/reportes/expediente` · `REP-01`):**
   - Selector de visitante (solo `administrador`) + rango `desde`/`hasta` + checkbox `Solo sellos válidos`.
   - **Bloque 1:** Ficha médica y de accesibilidad (resaltando `grupoSanguineo`, `telefonoEmergencia` y `especificacionesAccesibilidad` con icono `accessible`).
   - **Bloque 2:** Resumen del pasaporte (`codigoPasaporte`, `rangoActual`, KPIs) + medallas obtenidas.
   - **Bloque 3:** Tabla cronológica de sellos con ubicación territorial, categorías y coordenadas 3D (`lat`, `lon`, `elevación`, `altura`).
2. **`CoberturaRutasReportePageComponent` (`/reportes/cobertura-rutas` · `REP-02`):**
   - Filtros: Estado, Municipio, Categoría temática, Dificultad, Tipo (`fija`/`dinámica`) y selector de visitante evaluado (solo para roles no visitante).
   - KPIs: Total rutas evaluadas, Rutas completadas y Promedio global de cobertura (`%`).
   - Tabla: Ruta, Ubicación, Tipo/Dificultad, Secuencia unificada (`conforma ∪ usa`), Hitos sellados / Totales, `%` de avance (barra visual + texto mono) y Estado del recorrido.
3. **`AfluenciaHitosReportePageComponent` (`/reportes/afluencia` · `REP-03`):**
   - Filtros: Estado, Municipio, Categoría, Estado operativo, checkbox `Solo con co-ubicación vertical (misma lat/lon)` y checkbox `Solo mi competencia` (activo por defecto en `ente_publico`).
   - KPIs: Total hitos, Disponibles, En restauración/clausurados y Total de sellos presenciales válidos.
   - Tabla: Hito y ubicación, Categorías, Estado operativo, Coordenadas 3D (`lat`, `lon`, `elevación`, `altura`), Hitos en la misma coordenada horizontal y Sellos presenciales válidos.
