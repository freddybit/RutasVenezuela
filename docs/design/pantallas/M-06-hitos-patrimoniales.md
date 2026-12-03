# M-06 · Catálogo de Hitos Patrimoniales, Georreferenciación 3D y Ubicaciones (`/hitos`)

Fuente: mockups `[M-05]` (mitad inferior, pág. 25) y `[M-06]` (pág. 26) de `docs/RutasVenezuela_Grupo6.pdf`, localizador `/hitos` de `docs/design/pantallas/M-08-cronogramas.md` (§3), `docs/specs/03-hitos-patrimoniales.md` (`D-25`) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).

---

## 1. Objetivo, roles y requisitos

| | |
| --- | --- |
| Objetivo | Catalogar hitos patrimoniales con sus categorías, estado operativo, georreferenciación tridimensional (permitiendo co-ubicación vertical) y horarios de atención, además de permitir su consulta filtrada y el mantenimiento administrativo de ubicaciones 3D. |
| Requisitos | `REQ-02` (catalogación, ficha y unicidad en parroquia), `REQ-03` (georreferenciación 3D y depuración física), `D-18`, `D-20` (`competencia=mia`), `D-25`, `RR-02`, `RR-03`, `RR-04`, `RR-05`, `RR-06`, `RR-07`, `RR-12`. |
| Roles con acceso | **CRUD completo (hitos + pestaña Ubicaciones 3D):** `administrador`. **Cambio de estado en su competencia:** `ente_publico`. **Solo lectura:** `visitante`, `guia`, `comercio`. |
| Entradas en menú lateral | `administrador`: `TERRITORIO` → **Catálogo de hitos** (`/hitos`, icono `location_on`). `ente_publico`: `PATRIMONIO` → **Hitos de mi competencia** (`/hitos`, icono `account_balance`). `visitante`: `EXPLORAR` → **Hitos patrimoniales** (`/hitos`, icono `location_on`). |

---

## 2. Rutas y flujo de navegación

1. **`/hitos`:** catálogo principal y localizador multi-rol. Para `administrador` muestra 2 pestañas (`Catálogo de hitos` | `Ubicaciones 3D`).
2. **`/hitos/nuevo` (`[M-06]`):** formulario completo de registro (solo `administrador`). Admite query params opcionales `idEstado`, `idMunicipio`, `idParroquia` cuando se invoca desde `[M-05]`.
3. **`/hitos/:id/editar` (`[M-06]`):** formulario de edición precargado (solo `administrador`).
4. **`/hitos/:id`:** ficha integral de lectura del hito (todos los roles).
5. **Integración en `/territorio` (`[M-05]`):** `HitosParroquiaPanelComponent` debajo de los 4 KPIs de la parroquia seleccionada.

---

## 3. Vista 1 · `/hitos` (`HitosPageComponent`)

### 3.1 Cabecera y pestañas por rol
- **Migas:**
  - `administrador`: `Territorio / Catálogo de hitos` (o `Territorio / Ubicaciones 3D` en pestaña 2).
  - `ente_publico`: `Patrimonio / Hitos de mi competencia`.
  - `visitante`, `guia`, `comercio`: `Explorar / Hitos patrimoniales`.
- **H1 y acciones de cabecera:**
  - `administrador`: `"Catálogo de hitos patrimoniales"` + botón primario **+ Registrar hito** (`add` → `/hitos/nuevo`).
  - `ente_publico`: `"Hitos patrimoniales"` + conmutador/pill destacado **Solo mi competencia** (`competencia=mia`, activado por defecto para este rol).
  - `visitante` / `guia` / `comercio`: `"Hitos patrimoniales"` (sin botones de escritura).
- **Selector de pestañas (solo `administrador`, `role="tablist"`):**
  - Pestaña 1 (`id="tab-hitos"`): **Catálogo de hitos**.
  - Pestaña 2 (`id="tab-ubicaciones"`): **Ubicaciones 3D**.
  - Navegación por teclado (flechas izquierda/derecha + Tab), indicador activo con borde inferior `2px solid --color-primary` y texto `--color-primary` en `600`. Los demás roles no ven este selector.

### 3.2 Pestaña 1 · Tabla de hitos (`DataTableComponent` + TanStack Table)
Datos de `GET /api/hitos`. Tamaño de página por defecto **20**, orden por defecto `nombre ASC`. Todos los filtros, búsqueda y paginado viven en el servidor y se sincronizan con los query params de la URL.

| Etiqueta | Campo API | Ordenable (`sortBy`) | Formato |
| --- | --- | --- | --- |
| Hito | `nombre` | sí (`nombre`) | Texto 500, enlace a `/hitos/:id` |
| Categorías | `categorias` | no | Chips neutros capitalizados (ej. `Histórico · Museo`) |
| Parroquia | `parroquia.nombre` | sí (`parroquia`) | Texto |
| Municipio | `municipio.nombre` | sí (`municipio`) | Texto |
| Estado | `estado.nombre` | sí (`estado`) | Texto |
| Estado operativo | `estadoOperativo` | sí (`estadoOperativo`) | `HitoEstadoBadgeComponent` (indicador + etiqueta); si `!admiteActividades`, nota auxiliar `"No admite actividades"` |
| Acceso | `libreAcceso` | no | `"Libre acceso"` / `"Con horario"` |
| Elevación (m s. n. m.) | `ubicacion.elevacionSobreNivelMar` | sí (`elevacion`) | Número con 1–2 decimales en `--font-mono`, alineado a la derecha |
| Acciones | — | no | Según rol (ver abajo) |

- **Buscador y filtros avanzados:**
  - Buscador `q` (`role="search"`, debounce `300 ms`, placeholder `"Buscar por nombre, ubicación o categoría…"`).
  - Selects en cascada **Estado → Municipio → Parroquia** (`CatalogoTerritorialService`, `limit=100`).
  - Select **Categoría** (poblado desde `GET /api/hitos/categorias`, etiquetas capitalizadas).
  - Select **Estado operativo** (`Todos`, `Disponible`, `En restauración`, `Clausurado temporalmente`, `Cerrado permanentemente`).
  - Select **Acceso** (`Todos`, `Libre acceso`, `Con horario`).
  - Checkbox/Toggle **Solo mi competencia** (visible únicamente para `ente_publico`).
  - Chips de filtros activos + botón **Limpiar filtros**.
- **Acciones por fila:**
  - **Todos los roles:** **Ver ficha** (`visibility` → `/hitos/:id`).
  - **`administrador`:** **Editar** (`edit` → `/hitos/:id/editar`), **Cambiar estado** (`published_with_changes`), **Cerrar permanentemente** (`delete`, deshabilitado con `title` explicativo si ya está en `'cerrado permanentemente'`).
  - **`ente_publico`:** **Cambiar estado** (`published_with_changes`), habilitado únicamente si `hito.enMiCompetencia === true`; si `enMiCompetencia === false`, botón deshabilitado o oculto con motivo `"Fuera de tu competencia territorial"`.

### 3.3 Modales operativos desde `/hitos` y `[M-05]`
- **Modal Cambiar estado operativo (`480 px`):**
  - Muestra el nombre del hito y radios con los 4 valores válidos de `[RR-04]` (`disponible`, `en restauración`, `clausurado temporalmente`, `cerrado permanentemente`).
  - Al abrir el modal, consulta `GET /api/hitos/:id` para conocer `resumenOperativo.actividadesActivas`.
  - **Advertencia `[RR-12]`:** si `actividadesActivas > 0` y el estado seleccionado es `'clausurado temporalmente'` o `'cerrado permanentemente'`, muestra un bloque de advertencia `--color-warning-bg` / `--color-warning`: *"Atención (regla RR-12): este hito tiene {N} actividades activas programadas que pasarán automáticamente a estado Cancelada."*
  - Envía `PATCH /api/hitos/:id/estado` y muestra toast con el resultado (incluyendo cuántas actividades se cancelaron si aplica).
- **Modal Confirmar cierre permanente (`480 px`, foco en botón seguro):**
  - Título: `"¿Cerrar permanentemente «{nombre}»?"`
  - Cuerpo: `"Se aplicará un borrado lógico cambiando el estado del hito a Cerrado permanentemente. El registro se conservará en la base de datos para mantener la validez de los sellos presenciales, credenciales y reseñas históricas."`
  - Si `actividadesActivas > 0`, agrega aviso `[RR-12]` sobre la cancelación automática de esas actividades.
  - Botones: **Conservar estado** (secundario) / **Cerrar permanentemente** (peligro → `DELETE /api/hitos/:id`).

### 3.4 Pestaña 2 · Ubicaciones 3D (solo `administrador`, `[REQ-03]`)
Datos de `GET /api/ubicaciones`. Tamaño de página por defecto **20**, orden por defecto `id ASC`.

| Etiqueta | Campo API | Ordenable (`sortBy`) | Formato |
| --- | --- | --- | --- |
| ID | `id` | sí (`id`) | `#19` (`--font-mono`) |
| Latitud | `latitud` | sí (`latitud`) | 6 decimales en `--font-mono`, derecha |
| Longitud | `longitud` | sí (`longitud`) | 6 decimales en `--font-mono`, derecha |
| Elevación s. n. m. (m) | `elevacionSobreNivelMar` | sí (`elevacion`) | 2 decimales en `--font-mono`, derecha |
| Altura interna (m) | `alturaDentroEstructura` | sí (`altura`) | 2 decimales en `--font-mono`, derecha |
| Usos | `usos.total` | no | `"2 usos (1 hito · 1 parada)"` / `"Sin uso"` |
| Acciones | — | no | **Recalibrar** (`edit`), **Eliminar** (`delete`, deshabilitado si `usos.total > 0` con motivo `"Esta ubicación está asignada a hitos, comercios o paradas."`) |

- **Filtros:** buscador `q` + checkbox **Solo ubicaciones sin uso** (`soloSinUso=true`).
- **Modal Recalibrar ubicación (`480 px`):** inputs numéricos `Latitud`, `Longitud`, `Elevación s. n. m. (m)` y `Altura interna (m)` con validación `[RR-02]` (`[-90, 90]`, `[-180, 180]`, `altura >= 0`); muestra aviso si `usos.total > 1` indicando que la recalibración afectará a los elementos que comparten esa coordenada. Envía `PATCH /api/ubicaciones/:id`. Maneja `409` si la cuádrupla resultante ya existe.
- **Modal Eliminar ubicación (`480 px`):** confirma el borrado físico definitivo (`DELETE /api/ubicaciones/:id`) de coordenadas sin uso (`usos.total === 0`).

---

## 4. Vista 2 · `/hitos/nuevo` y `/hitos/:id/editar` (`HitoFormPageComponent`, `[M-06]`)

### 4.1 Layout y estructura
- **Migas:** `Territorio / Catálogo de hitos / {Registrar hito | Editar hito}` + enlace `← Volver al catálogo` (o `← Volver a {Parroquia}` si viene desde `[M-05]`).
- **Cabecera:** `H1` (`"Registrar hito"` o `"Editar hito: {nombre}"`) + subtítulo `"Los campos marcados con * son obligatorios."`
- **Rejilla (`lg:grid-cols-[1fr_320px] gap-6 items-start`):**
  - En escritorio (`≥ 1024 px`): columna principal de tarjetas a la izquierda + panel lateral `sticky top-6` (`320 px`) a la derecha.
  - En tablet/móvil (`< 1024 px`): una sola columna apilada; el panel lateral se muestra debajo antes de la barra de acciones.

### 4.2 Tarjetas de la columna principal

1. **Identificación:**
   - **Nombre del hito (`*`):** texto, máx. `150` caracteres, contador visible. Al cambiar (debounce `350 ms`) cuando hay `idParroquia`, consulta `GET /api/hitos/verificar-nombre` y muestra `"✓ Nombre disponible en {Parroquia}"` (`--color-success`) o error `"Ya existe un hito con ese nombre en {Parroquia}."` (`--color-danger`).
   - **Descripción:** `<textarea>` opcional.
   - **Categorías (`*`, `[RR-06]`):** grilla de checkboxes con las categorías existentes (`GET /api/hitos/categorias`, sugerencias base: `histórico`, `religioso`, `arquitectura`, `museo`, `mirador`, `arte`, `naturaleza`, `plaza`, `monumento`, `parque`, `fortaleza`, `teatro`, `cultural`) + input compacto `+ Agregar categoría` (limpia `.trim().toLowerCase()`, máx. `50`, sin duplicados). Exige al menos `1` categoría seleccionada.
   - **Estado operativo (`*`, `[RR-04]`):** 4 tarjetas/radios (`Disponible` por defecto al crear, `En restauración`, `Clausurado temporalmente`, `Cerrado permanentemente`) con su indicador visual de `docs/design/sistema-de-diseno.md` §2.4.
2. **Ubicación territorial (`*`):**
   - Tres `<select>` en cascada: **Estado (`*`) → Municipio (`*`) → Parroquia (`*`)** cargados con `CatalogoTerritorialService` (`limit=100`). En creación acepta preselección por query params (`idEstado`, `idMunicipio`, `idParroquia`).
3. **Ubicación geográfica (`*`, Valores decimales, `[REQ-03]`, `[RR-02]`):**
   - Grid de 4 campos numéricos (`--font-mono`, `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3`):
     - **Latitud (`*`):** rango `[-90, 90]`, hasta 6 decimales (`step="0.000001"`).
     - **Longitud (`*`):** rango `[-180, 180]`, hasta 6 decimales (`step="0.000001"`).
     - **Elevación s. n. m. (m) (`*`):** rango `[-500, 9000]`, hasta 2 decimales (`step="0.01"`).
     - **Altura interna (m) (`*`):** rango `[0, 9999.99]`, hasta 2 decimales (`step="0.01"`), default `0.00`.
   - **Aviso de co-ubicación horizontal:** cuando `Latitud` y `Longitud` son válidas, consulta `GET /api/hitos/misma-coordenada` (con `excluirIdHito` en edición). Si `total > 0`, muestra una alerta informativa (`--color-info-bg`, icono `info`): *"Otro hito comparte esta latitud y longitud. {Nombre} está registrado a {altura} m dentro de la misma estructura. Ambos hitos pueden coexistir; la altura distingue el nivel de cada uno."*
4. **Acceso y horario (`*`, `[RR-05]`, `[RR-07]`):**
   - Selector de 2 tarjetas radio:
     - **Libre acceso** (`"Sin horario de visita"`).
     - **Con horario de visita** (`"Requiere al menos un horario regular o especial"`).
   - Cuando está seleccionado **Con horario de visita**:
     - **Matriz semanal (Lunes a Domingo):** tabla de 7 filas (`lunes`…`domingo`). Cada fila tiene un switch/checkbox de habilitación; si está deshabilitado muestra `"Cerrado"`; si está habilitado muestra dos `<input type="time">` (`Apertura`, `Cierre`, `--font-mono`), validando `[RR-03]` (`horaApertura < horaCierre`).
     - **Días especiales (`[RR-07]`):** lista de chips `DD/MM/AAAA · HH:mm–HH:mm ×` + botón `+ Agregar día especial` que despliega una fila inline con datepicker `fecha` (`YYYY-MM-DD`), `horaApertura` y `horaCierre` (validando `[RR-03]` y `[RR-07]`).
     - Validación `[RR-05]`: si `libreAcceso === false` y no hay al menos 1 día activo ni 1 día especial, muestra error `"RR-05: Un hito sin libre acceso debe tener al menos un horario de visita."`

### 4.3 Panel lateral y barra de cierre (`[M-06]`)
- **Tarjeta Resumen:** Parroquia, Municipio, Estado, Categorías seleccionadas, Altura compuesta (`"{elevacion} + {alturaInterna} m"` en `--font-mono`) y resumen textual del horario (`"Libre acceso"` o días activos).
- **Tarjeta Hitos en la misma coordenada:** muestra el hito actual (`Nuevo` o `Editando`) con su altura en `--font-mono` junto con los hitos existentes devueltos por `GET /api/hitos/misma-coordenada`, ordenados verticalmente por `alturaDentroEstructura DESC`.
- **Barra inferior de acciones:**
  - Indicador de estado de cambios a la izquierda (`"Borrador sin guardar"` / `"Cambios pendientes"`).
  - Botones a la derecha: **Cancelar** (secundario), **Guardar y registrar otro** (secundario, visible solo en creación: guarda el hito, muestra toast de éxito, limpia identificación/coordenadas/horarios y conserva Estado/Municipio/Parroquia), y **Registrar hito** / **Guardar cambios** (primario).

---

## 5. Vista 3 · `/hitos/:id` (`HitoDetallePageComponent`)

- **Cabecera:** migas `Catálogo de hitos / {Nombre del hito}`, `H1` con el nombre + `HitoEstadoBadgeComponent`, línea de contexto `Parroquia · Municipio · Estado`, chips de categorías, badge de acceso (`Libre acceso` / `Con horario`), y botones según rol (**Editar** para `administrador`, **Cambiar estado** para `administrador` o `ente_publico` con `enMiCompetencia === true`).
- **Tarjetas de detalle:**
  1. **Descripción y ficha patrimonial:** descripción completa o `"Sin descripción registrada."`
  2. **Georreferenciación tridimensional (`--font-mono`):** `Latitud`, `Longitud`, `Elevación s. n. m. (m)` y `Altura dentro de estructura (m)`, más lista de hitos co-ubicados si `hitosMismaCoordenada.length > 0`.
  3. **Horarios de visita:** tabla con horarios regulares (`Día`, `Apertura`, `Cierre`) y sección de días especiales (`Fecha`, `Apertura`, `Cierre`) si `libreAcceso === false`; si `libreAcceso === true`, mensaje `"Hito de libre acceso permanente (sin restricción de horario)."`
  4. **Resumen operativo:** 4 métricas en `--font-mono`: `Cronogramas`, `Actividades activas`, `Rutas asociadas`, `Puntos RA`.

---

## 6. Estados obligatorios y accesibilidad (WCAG AA)

- **Estados en todas las vistas:** carga con esqueletos + `aria-busy="true"`; vacío diferenciando sin registros vs. sin coincidencias con filtros + **Limpiar filtros**; error con `role="alert"` + **Reintentar** y traducción legible de `400`, `403`, `404` y `409` conservando códigos `RR-02`…`RR-12`; protección preventiva con `rolGuard` + manejo de `403`.
- **Accesibilidad:**
  - Un único `H1` por ruta; orden lógico de encabezados (`H1 → H2 → H3`).
  - Estados operativos siempre representados con **color + icono/forma + etiqueta textual**.
  - Todos los inputs tienen `<label>` visible con `(obligatorio)`, `aria-required="true"`, `aria-invalid` y `aria-describedby` apuntando al error.
  - Resumen de errores en cabecera del formulario/modal al intentar guardar con fallos, moviendo el foco al primer campo inválido.
  - Objetivos táctiles mínimo `44 × 44 px` en móvil (`< 768 px`) y anillo de foco visible `--color-focus`.
