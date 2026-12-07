# Diseño UI · Reportes de Cobertura Territorial, Realidad Aumentada e Historial del Visitante (`/reportes/...`)

Fuente: `docs/specs/13-reportes-cobertura-e-historial.md` (`REP-04`, `REP-05`, `REP-06`, `D-23`, `D-30`, `D-35`), `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`) y referencia compartida en `docs/design/pantallas/reportes-pasaporte-y-rutas.md` (`REP-01`…`REP-03`).

---

## 1. Objetivo, roles y navegación (`ShellComponent`)

| Reporte | Ruta Angular | Roles permitidos | Entrada en `ShellComponent` | Propósito |
| :--- | :--- | :--- | :--- | :--- |
| **`REP-04`** Cobertura Territorial | `/reportes/cobertura-territorial` | `administrador`, `ente_publico` | `REPORTES` → **Cobertura territorial** (`analytics`) | Identificar parroquias y municipios sin hitos registrados para priorizar la ampliación del catálogo patrimonial (filtrado por competencia `D-20` para `ente_publico`). |
| **`REP-05`** Cobertura de RA | `/reportes/cobertura-ra` | `administrador`, `ente_publico` | `REPORTES` → **Cobertura de RA** (`radar`) | Identificar hitos (en especial `disponible`) sin puntos de anclaje 3D y medir el `%` de cobertura RA por municipio. |
| **`REP-06`** Historial del Visitante | `/reportes/historial-visitante` | `visitante`, `administrador` | `visitante`: `MIS REPORTES` → **Mi historial** (`history`)<br>`administrador`: `REPORTES` → **Historial visitante** (`history`) | Consultar cronológicamente por mes recorridos, hitos visitados, reseñas emitidas, credenciales digitales, montos abonados e incidencias reportadas. |

---

## 2. Estructura visual compartida (`D-23`, `D-30`, `D-16`)

- **Cabecera del reporte:** etiqueta superior `Reportes oficiales · REP-0X`, título `H1`, subtítulo contextual con fecha de generación (`font-mono`) y botón primario **`Exportar PDF`** (`bg-primary text-white`, icono `picture_as_pdf`, deshabilitado mientras carga o exporta).
- **Barra de filtros en servidor:** tarjeta `bg-surface rounded-lg border border-border p-4 shadow-card` con selectores en cascada (`Estado → Municipio`), selects específicos, toggles booleanos y botón **Limpiar**.
- **Tarjetas KPI:** grilla responsiva `grid-cols-2 lg:grid-cols-4 gap-3` con valores en `font-mono text-2xl font-bold`.
- **Tablas principales limpias (máx. 5–6 columnas, 1 dato claro por celda):** diseño conciso en pantalla dejando los desgloses extensos (4 estados operativos, parámetros 3D de cada anclaje, detalles de credencial/reseña) en el modal **Ver detalle** y en las tablas completas del documento `.pdf` generado por `PdfExportService` (`orientacion: 'landscape'`).
- **Responsive (≥ 360 px):** cabecera, filtros y pestañas apilan/envuelven con controles táctiles `min-h-10` / `min-h-9` y tablas con `overflow-x-auto`.

---

## 3. Detalle por Pantalla

### 3.1 `CoberturaTerritorialReportePageComponent` (`/reportes/cobertura-territorial` · `REP-04`)
- **Filtros:** Estado, Municipio (cascada), Estado operativo (`disponible`, `en restauración`, `clausurado temporalmente`, `cerrado permanentemente`), checkbox `Solo parroquias sin hitos`, checkbox `Solo mi competencia` (solo `ente_publico`, marcado por defecto) y botón **Limpiar**.
- **KPIs (4):** `Parroquias totales`, `Parroquias sin hitos` (resaltado ámbar/alerta si `> 0`), `Cobertura parroquial (%)` y `Total de hitos`.
- **Pestañas:** `Por parroquia` (por defecto) y `Resumen territorial` (tablas consolidadas por estado y por municipio).
- **Tabla principal (`Por parroquia`, 6 columnas):** `Parroquia` | `Municipio` | `Estado` | `Disponibles` | `Total hitos` (badge `Sin hitos` en ámbar cuando es `0`) | `Acciones` (**Ver detalle**).
- **Modal Ver detalle:** desglose de los 4 estados operativos de la parroquia (`disponible`, `en restauración`, `clausurado temporalmente`, `cerrado permanentemente`), alerta prioritaria si tiene `0` hitos y resumen agregado del municipio y estado correspondientes.
- **Exportación PDF (`PdfExportService`):** KPIs + Tabla 1 (Resumen por estado) + Tabla 2 (Resumen por municipio) + Tabla 3 (Detalle por parroquia con los 4 estados operativos y total).

### 3.2 `CoberturaRaReportePageComponent` (`/reportes/cobertura-ra` · `REP-05`)
- **Filtros:** Estado, Municipio (cascada), Categoría temática, Estado operativo, checkbox `Solo sin anclajes RA`, checkbox `Solo mi competencia` (solo `ente_publico`, marcado por defecto) y botón **Limpiar**.
- **KPIs (4):** `Total de hitos`, `Con anclajes RA`, `Sin anclajes RA` (alerta si `> 0`) y `Cobertura RA (%)`.
- **Pestañas:** `Por hito` (por defecto) y `Cobertura por municipio`.
- **Tabla principal (`Por hito`, 5 columnas):** `Hito` | `Ubicación` (`municipio` / `parroquia`) | `Estado operativo` | `Anclajes RA` (conteo tabular + badge `Sin anclajes` / `Con RA`) | `Acciones` (**Ver detalle**).
- **Tabla secundaria (`Cobertura por municipio`, 5 columnas):** `Municipio` | `Estado` | `Con RA / Total` | `Sin RA` | `% Cobertura`.
- **Modal Ver detalle:** categorías del hito, estado operativo, lista completa de `punto_geoespacial` asociados (código de recurso 3D, `lat`, `lon`, `altitudRespectoSuelo`, `azimut`, `inclinacion`, `rotacion`, `radioEfectivo`, `escalaVisualizacion`) y enlace rápido `Gestionar anclajes en RA` (`/ra/puntos`) para `administrador`.
- **Exportación PDF (`PdfExportService`):** KPIs + Tabla 1 (Cobertura RA por municipio) + Tabla 2 (Detalle por hito con estado, municipio, parroquia, categorías, estado operativo, cantidad de anclajes y códigos de recursos 3D).

### 3.3 `HistorialVisitanteReportePageComponent` (`/reportes/historial-visitante` · `REP-06`)
- **Filtros:** Selector de visitante (visible solo para `administrador`, soporta `?visitante=`), rango `Desde` / `Hasta`, `Tipo de registro` (`Todos`, `Recorridos`, `Visitas a hitos`, `Credenciales`) y botón **Limpiar**. Validación inline si `desde > hasta`.
- **KPIs (4):** `Rutas completadas`, `Hitos visitados`, `Evaluaciones emitidas` y `Monto total abonado` (`Bs.`).
- **Pestañas:**
  - `Historial mensual` (por defecto): tarjetas agrupadas por mes (`etiquetaMes`, subtotales del mes) con tabla limpia de **6 columnas**: `Fecha` | `Ruta o hito` | `Estado` (`Completada` / `En curso` / `Visita sellada` / `Credencial`) | `Evaluación` (`Emitida` / `Pendiente`) | `Monto (Bs.)` | `Acciones` (**Ver detalle**).
  - `Credenciales` (6 cols): `Código` | `Fecha` | `Destino` | `Beneficiarios` | `Estado` | `Monto (Bs.)`.
  - `Reseñas` (5 cols): `Código` | `Fecha` | `Destino` | `Calificación` | `Seguridad`.
  - `Incidencias` (5 cols): `N.º` | `Fecha` | `Afectado` | `Severidad` | `Estado`.
- **Modal Ver detalle (fila mensual):** tipo de registro, ubicación territorial, estado de ruta o visita, credencial digital asociada (`codigoCredencial`, `estadoPase`, `cantidadBeneficiarios`, `montoAbonado`) y reseña emitida (`codigoResenia`, `calificacion`).
- **Exportación PDF (`PdfExportService`):** Ficha del visitante (`seccionesClaveValor`) + KPIs + Tablas mensuales con todas las columnas (`Fecha`, `Tipo`, `Ruta o hito`, `Completada`, `Evaluación`, `Credencial`, `Monto Bs.`) + tablas de `Credenciales`, `Reseñas` e `Incidencias reportadas`.

---

## 4. Estados obligatorios y accesibilidad (WCAG AA)

- **Carga:** esqueleto con `animate-pulse` y `aria-busy="true"`; botón `Exportar PDF` deshabilitado hasta tener datos listos.
- **Vacío:** mensaje claro cuando no hay registros para los filtros seleccionados, con acceso rápido a **Limpiar filtros**.
- **Error / Sin permisos:** alerta con `role="alert"` y botón **Reintentar**; rutas protegidas con `rolGuard` y manejo explícito de respuestas `403`.
- **Accesibilidad:** contraste AA ≥ 4,5:1 (`#14365D` / `#0F172A` sobre `#FFFFFF` / `#F8FAFC`), `<label for>` en cada filtro, badges con texto explícito (nunca solo color) y modales cerrables mediante botón **Cerrar** y tecla `Escape`.
