# Diseño UI · Rutas Turísticas Fijas y Dinámicas (`/rutas` y `/rutas/:id`)

Fuente: `docs/specs/08-rutas-turisticas.md` (`D-27`) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).

---

## 1. Objetivo, roles y navegación

| | |
| --- | --- |
| Objetivo | Explorar, filtrar, construir y auditar circuitos turísticos fijos y dinámicos, marcar rutas favoritas (`REQ-27`), revisar la cobertura de sellos del visitante (`REQ-26`), consultar itinerarios de guías/experiencias (`REQ-09`) y simular tiempos estimados de llegada (`REQ-30`). |
| Rutas | `/rutas` y `/rutas/:id` (todos los roles autenticados). |
| Menú lateral (`ShellComponent`) | `administrador`: `MOVILIDAD` → **Rutas fijas** (`/rutas`, `route`). `visitante`: `EXPLORAR` → **Rutas** (`/rutas`, `route`). `guia`: `OPERACIÓN` → **Itinerarios asignados** (`/rutas`, `route`). `ente_publico`: `PATRIMONIO` → **Rutas turísticas** (`/rutas`, `route`). |

---

## 2. Vista 1 · `/rutas` (`RutasPageComponent`)

- **Cabecera:** título contextual (`Rutas fijas`, `Rutas turísticas`, `Itinerarios asignados`) y botón primario `+ Nueva ruta fija` (para `administrador`) o `+ Crear ruta personalizada` (para `visitante`).
- **Filtros en servidor:** buscador `q` (`300 ms`), cascada **Estado → Municipio**, **Categoría temática**, **Dificultad** (`baja`, `media`, `alta`), **Tipo** (`fija` / `dinámica`), **Estado** (`activa` / `inactiva`, visible por defecto en `administrador`), más toggles contextuales (`Solo mis favoritas` y `Solo mis rutas` para `visitante`; `Mis itinerarios asignados` para `guia`).
- **Tabla (`DataTableComponent`):** columnas `Ruta` (con enlace a `/rutas/:id`), `Ubicación`, `Tipo`, `Categorías`, `Dificultad`, `Duración (h)` (mono), `Recorridos` (mono), `Estado`, y `Acciones` (`Ver detalle`, `Favorita` estrella para visitante, `Editar` y `Activar/Desactivar` para admin o visitante dueño).
- **Modal Constructor de Ruta (`Crear / Editar`):**
  - Campos base: municipio, nombre del recorrido, duración (horas), dificultad, preferencia de transporte y hora de inicio (`TIME`).
  - **Constructor secuencial de hitos:** selector de hito + botón Añadir, y lista ordenada `1..N` con botones Subir, Bajar y Quitar (validando mínimo 2 hitos).
  - **Selector de vías (`se_despliega`):** checkboxes de vías (`codigoVia · tipoVia · estadoVia`) validando mínimo 1 vía (`[RR-15]`).
- **Modal de confirmación lógica:** cambiar estado entre `'activa'` e `'inactiva'` (`[RR-16]`).

---

## 3. Vista 2 · `/rutas/:id` (`RutaDetallePageComponent`)

- **Cabecera:** migas `Rutas / Detalle`, nombre del recorrido, ubicación (`Municipio, Estado`), badges (`Fija`/`Dinámica`, `Dificultad`, `Activa`/`Inactiva`), botón **Favorita** (visitante) y enlace **Volver al catálogo**.
- **Tarjeta de Cobertura (`[REQ-26]`, visible para `visitante`):** barra de progreso (`hitosSellados / totalHitos` — `porcentajeAvance%`), badge de recorrido completado y lista de hitos faltantes.
- **Simulador de ETA (`[REQ-30]`):** selector interactivo de `Hora de salida` y `Modo de transporte` (`a pie`, `bicicleta`, `transporte público`, `vehículo adaptado`) que consulta `GET /api/rutas/:id?horaSalida=...&modoTransporte=...`, mostrando `Hora estimada de finalización`, `Duración total estimada` y alertas viales/incidencias activas.
- **Itinerario secuencial unificado (`1..N`):** línea de tiempo combinando hitos (`conforma`) y paradas (`usa`) ordenados por posición, cada uno con su `horaEstimadaLlegada`, categoría o modalidad, y estado de sello para visitante.
- **Paneles complementarios:** vías del circuito (`se_despliega`), guías adscritos y experiencias (`[REQ-09]`), e incidencias activas (`reporte_ruta`).
