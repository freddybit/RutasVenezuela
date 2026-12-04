# Reportes de Incidencias en Ruta y Gestión Institucional (`/incidencias`)

Fuente: `docs/specs/11-incidencias-en-ruta.md` (`REQ-18`, `REQ-19`, `D-33`, `RR-38`…`RR-45`), referencia lateral `SUPERVISIÓN → Incidencias por validar` (`docs/RutasVenezuela_Grupo6.pdf`, `[M-09]`/`[M-10]`) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).

---

## 1. Objetivo, roles y accesos en `ShellComponent`

| Pantalla | Ruta Angular | Rol permitido | Entrada en barra lateral | Propósito |
| :--- | :--- | :--- | :--- | :--- |
| **Incidencias en ruta** | `/incidencias` | `administrador`, `ente_publico`, `visitante`, `guia`, `comercio` | `ente_publico`: `SUPERVISIÓN` → **Incidencias por validar** (`report_problem`)<br>`visitante`: `EXPLORAR` → **Incidencias en ruta** (`report_problem`)<br>`guia`: `OPERACIÓN` → **Incidencias en ruta** (`report_problem`)<br>`administrador`: `INSTITUCIONES` → **Incidencias en ruta** (`report_problem`) | Notificar obstáculos en hitos o vías (`visitante`, `guia`, `ente_publico`), editar reportes preliminares propios, y ejecutar verificación, prórroga y cierre institucional (`ente_publico` dentro de su competencia territorial `D-20`). |

---

## 2. Layout y cabecera

- **Migas de pan / contexto:** indicador superior según rol (`Supervisión institucional`, `Reporte ciudadano y en ruta`, `Consulta operativa`).
- **Cabecera:** `H1` **"Incidencias en ruta"** con subtítulo explicativo por rol y botón primario **`Reportar incidencia`** (`add_alert` / `+`), visible únicamente para `visitante`, `guia` y `ente_publico`.
- **Banner informativo para `ente_publico`:** nota sutil indicando que la verificación, prórroga y cierre solo se habilitan sobre hitos dentro de sus municipios de competencia (`D-20`) o vías asociadas a rutas en su competencia (o sin rutas asignadas).
- **Responsive (≥ 360 px):** cabecera apila título y CTA en móvil; pestañas, filtros y acciones envuelven con objetivos táctiles mínimos `min-h-11 md:min-h-9` (`44 px` en móvil).

---

## 3. Pestañas de estado y barra de filtros en servidor (`D-03`)

1. **Pestañas rápidas de `estadoOperativo`:**
   - **`Todas`** *(por defecto)*, **`Preliminares`**, **`Activas`**, **`Resueltas`**.
2. **Filtros avanzados sobre la tabla:**
   - Buscador textual `q` integrado en `DataTableComponent` (`"Buscar por N.º de reporte, narrativa, hito o código de vía…"`).
   - Select **Severidad** (`Todas`, `Bajo`, `Medio`, `Crítico`).
   - Select **Tipo afectado** (`Todos`, `Hito patrimonial`, `Tramo de vía`).
   - Select contextual **Hito** (`idHito`) y **Tramo de vía** (`idInfraestructuraFisica`) alimentados desde `GET /api/incidencias/catalogos`.
   - Rango de fechas de detección: **Desde** (`desde`) y **Hasta** (`hasta`).
   - Toggles:
     - **"Solo mis reportes"** (`soloMios=true`, visible para `visitante`, `guia` y `ente_publico`).
     - **"Solo mi competencia"** (`competencia=mia`, visible únicamente para `ente_publico`).
     - **"Solo vencidas"** (`vencidos=true`).
   - Botón **Limpiar filtros** visible cuando exista algún filtro activo.

---

## 4. Tabla principal (`DataTableComponent` con TanStack Table, `D-03`)

**5 columnas limpias** en la tabla principal (un dato conciso por celda). Tamaño de página por defecto `10`, orden inicial `fechaDeteccion DESC`.

| Etiqueta | Campo API | Ordenable (`sortBy`) | Formato |
| :--- | :--- | :--- | :--- |
| N.º | `numeroReporte` | sí (`numeroReporte`) | `"#0001"` (`padStart(4, '0')`), fuente tabular |
| Afectado | `nombreHito` / `codigoVia` | no | Nombre del hito o `codigoVia` (+ `tipoVia` breve si es vía) |
| Severidad | `nivelSeveridad` | sí (`nivelSeveridad`) | Badge semántico: `Bajo` (verde `#E8F5E9` / `#1B5E20`), `Medio` (ámbar `#FFF8E1` / `#8A5300`), `Crítico` (rojo `#FDECEA` / `#9E1C1C`) |
| Estado | `estadoOperativo` + `estaVencido` | sí (`estadoOperativo`) | Badge semántico: `Preliminar` (neutro/ámbar), `Activo` (azul Orinoco), `Activo · Vencido` (rojo suave cuando `estaVencido === true`), `Resuelto` (verde) |
| Acciones | — | no | **Ver detalle** (todos); **Editar** (autor en `preliminar`); **Verificar**, **Prorrogar** y **Cerrar** (`ente_publico` con `enMiCompetencia === true` según el estado) |

*(La narrativa completa, fecha y hora de detección, fecha límite de resolución, prórroga con su justificación y trazabilidad de generador/verificador/cierre se muestran en el modal **Ver detalle**.)*

---

## 5. Modales (`features/incidencias/`)

1. **Ver detalle (`680 px`):**
   - Cabecera con `#numeroReporte`, badges de `nivelSeveridad`, `estadoOperativo` y alerta visual `Vencido` si `estaVencido === true`.
   - **Elemento afectado:** enlace navegable a `/hitos/:id` si es `hito` (con parroquia, municipio y estado) o ficha de `infraestructura_fisica` (`codigoVia`, `tipoVia`, `estadoVia`, `condicionTerreno`) si es `via`.
   - **Línea de tiempo y vigencia:** fecha y hora de detección (`HH:mm`), fecha límite de resolución estimada, y bloque resaltado de **Prórroga** (`fechaProrroga` + `justificacionProrroga`) cuando exista.
   - **Narrativa del evento:** texto íntegro del reporte.
   - **Trazabilidad institucional (`[RR-43]`…`[RR-45]`):** generador (`nombre` + `rol`), ente verificador (`enteVerifica.nombre`) y ente de cierre (`enteCierra.nombre`).
   - Pie con accesos contextuales (**Editar**, **Verificar**, **Prorrogar**, **Cerrar**) si el usuario y el estado lo permiten.
2. **Reportar incidencia (`640 px`):**
   - Grupo radio **Tipo de elemento afectado ***: `Hito patrimonial` vs `Tramo de vía` (cumplimiento estricto `[RR-39]` XOR).
   - Select filtrado de Hito o Tramo de vía *.
   - **Nivel de severidad *** (`Bajo`, `Medio`, `Crítico`).
   - **Fecha de detección** y **Hora de detección (`HH:mm`)** precargadas con la fecha/hora actual.
   - **Fecha límite de resolución *** (mostrada y obligatoria únicamente cuando el rol en sesión es `ente_publico`, con `min` = hoy).
   - **Narrativa del evento *** (`textarea`, mín. 10 caracteres, máx. 2000) con contador/ayuda.
3. **Editar reporte preliminar (`560 px`):**
   - Exclusivo para el autor original cuando `estadoOperativo === 'preliminar'`.
   - Permite modificar únicamente **Nivel de severidad** y **Narrativa del evento**, con aviso explícito de que tras la verificación institucional quedará inmutable.
4. **Verificar y activar (`520 px`):**
   - Exclusivo de `ente_publico` competente sobre reportes en `'preliminar'`.
   - Resumen de `#numeroReporte` y elemento afectado, **Fecha límite de resolución *** (`min` = fecha actual), y selector opcional **Ratificar o ajustar severidad**.
5. **Registrar prórroga (`540 px`):**
   - Exclusivo de `ente_publico` competente sobre reportes en `'activo'`.
   - Muestra `fechaResolucion` vigente (y `fechaProrroga` anterior si existiera), **Nueva fecha de prórroga *** (`> fechaResolucion` y `>= CURRENT_DATE`) y **Justificación de la prórroga *** (`textarea` obligatoria, `[RR-41]`).
6. **Cerrar incidencia (`480 px`):**
   - Exclusivo de `ente_publico` competente sobre reportes en `'activo'` o `'preliminar'`.
   - Confirmación explícita indicando que el reporte pasará a estado `'resuelto'` registrando al ente en sesión como `id_ente_cierra` (`[RR-45]`).

---

## 6. Estados obligatorios y accesibilidad (WCAG AA)

- **Carga:** esqueleto con `aria-busy="true"` en `DataTableComponent` y botones deshabilitados con indicador `"Guardando…"` / `"Procesando…"` durante mutaciones.
- **Vacío:** mensaje contextual cuando no hay incidencias registradas o cuando los filtros aplicados no arrojan coincidencias (con botón **Limpiar filtros**).
- **Error / Sin permisos:** banner con `role="alert"` alimentado por `extraerMensajeErrorHttp` y botón **Reintentar**; rutas protegidas con `rolGuard` y acciones mutadoras validadas tanto en UI como en API (`403`/`409`).
- **Accesibilidad:** contraste AA ≥ 4,5:1 (Paleta A `D-16`), badges con texto explícito (no solo color), `<label for>` en todo control, foco visible y cierre de modales mediante botón Cerrar o tecla `Escape`.
