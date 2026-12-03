# M-05 · Explorador Territorial Jerárquico y Catálogo de Horarios (`/territorio`)

Fuente: mockup `[M-05]` (`docs/RutasVenezuela_Grupo6.pdf`, pág. 25), `docs/specs/02-territorio-y-entes.md` (`D-24`) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).

---

## 1. Objetivo, roles y requisitos

| | |
| --- | --- |
| Objetivo | Administrar la división político-territorial jerárquica (`Estado → Municipio → Parroquia`) y el catálogo maestro de horarios reutilizable por hitos, comercios y paradas. |
| Requisitos | `REQ-01` (jerarquía y homonimia), parte territorial de `VA-03` (gestión exclusiva de datos maestros e integridad territorial), `D-18`, `D-24`, `RR-01` (todo estado tiene ≥ 1 municipio), `RR-03` (`dia_semana` y `hora_apertura < hora_cierre`). |
| Roles con acceso | Exclusivo `administrador` (protegido por `authGuard` y `rolGuard`). |
| Entrada en menú lateral | Sección `TERRITORIO` → **División territorial** (`/territorio`, icono `map`). |
| Frontera con `03-hitos` | La mitad superior de `[M-05]` (3 columnas + resumen KPI de la parroquia) vive aquí; la tabla CRUD de hitos de la mitad inferior pertenece a `feature/03-hitos-patrimoniales` y se integrará en el slot reservado debajo de los KPIs. Sin botón `Exportar`. |

---

## 2. Estructura general y pestañas (`/territorio`)

1. **Migas de pan (`<nav aria-label="Ruta de navegación">`):**
   - En pestaña **División territorial**: `Territorio / División territorial` en cabecera y, debajo del subtítulo, ruta jerárquica interactiva `Venezuela › {Estado} › {Municipio} › {Parroquia}` donde cada segmento anterior es clicable para retroceder o resetear la selección inferior.
   - En pestaña **Catálogo de horarios**: `Territorio / Catálogo de horarios`.
2. **Cabecera:**
   - `H1` (`--text-xl`, peso 700): **"División territorial y catálogo de horarios"**.
   - Subtítulo (`--text-sm`, `--color-text-muted`): **"Estados, municipios y parroquias del país, y horarios oficiales de atención."**
3. **Selector de pestañas (`role="tablist"`):**
   - Pestaña 1: **División territorial** (`id="tab-territorio"`).
   - Pestaña 2: **Catálogo de horarios** (`id="tab-horarios"`).
   - Navegación con teclado (flechas izquierda/derecha + Tab), indicador activo con borde inferior `2px solid --color-primary` y texto `--color-primary` en `600`.

---

## 3. Pestaña 1 · División territorial (`[M-05]` parte superior)

### 3.1 Layout y responsive
- **Escritorio (`≥ 1024 px`):** rejilla de 3 columnas iguales (`grid-cols-3 gap-4`) para `Estados` | `Municipios de {Estado}` | `Parroquias de {Municipio}`. Debajo, tarjeta de resumen de la parroquia seleccionada + slot de integración para hitos.
- **Tablet (`768–1023 px`):** `grid-cols-2` para Estados y Municipios y fila completa para Parroquias debajo.
- **Móvil (`360–767 px`):** una columna apilada (`grid-cols-1 gap-4`); los botones táctiles cumplen mínimo `44 × 44 px`. Modales en pantalla completa.

### 3.2 Tarjeta por columna (Estados, Municipios, Parroquias)
Cada columna usa `--color-surface`, borde `1px solid --color-border`, radio `--radius-lg`, sombra `--shadow-card`:
- **Cabecera:** título + contador en píldora monoespaciada (`Estados  24`, `Municipios de Mérida  23`, `Parroquias de Libertador  15`) + botón `+` (`aria-label="Nuevo estado"` / `"Nuevo municipio"` / `"Nueva parroquia"`, deshabilitado si falta seleccionar el padre).
- **Controles de filtro y orden:**
  - Buscador `q` (`role="search"`, debounce `300 ms`, botón limpiar).
  - Select compacto de ordenamiento (`sortBy`) + botón invertir dirección (`ASC`/`DESC`):
    - Estados: `Nombre`, `Municipios`.
    - Municipios: `Nombre`, `Parroquias`.
    - Parroquias: `Nombre`, `Hitos`.
- **Lista de ítems (`role="listbox"` o lista de botones seleccionables):**
  - Ítem activo resaltado con fondo `--color-primary` y texto blanco (como en `[M-05]`), `aria-current="true"`, asegurando contraste ≥ 4.5:1.
  - Cada fila muestra:
    - Nombre principal + subtítulo en `--text-xs` (`23 municipios`, `15 parroquias`, `9 hitos`).
    - En **Municipios** y **Parroquias**, cuando `ocurrenciasNombre > 1`, muestra insignia píldora (`--font-mono`, `--text-xs`): `"en {N} estados"` (para municipios) o `"en {N} municipios"` (para parroquias), replicando el badge homónimo de `[M-05]`.
    - Acciones rápidas por fila (siempre visibles al enfocar o en móvil, mínimo `36 px` escritorio / `44 px` móvil): **Editar** (`edit`) y **Eliminar** (`delete`).
- **Pie de columna:** texto `"Mostrando X–Y de Z"` (`--font-mono`) y botones compacto anterior/siguiente (`page`, `limit = 10`).

### 3.3 Estados por columna
- **Sin padre seleccionado** (Municipios sin Estado elegido, o Parroquias sin Municipio elegido): icono `touch_app` + `"Selecciona un estado para explorar sus municipios."` / `"Selecciona un municipio para explorar sus parroquias."`
- **Carga:** 4 filas esqueleto (`animate-pulse`), `aria-busy="true"`.
- **Vacío sin búsqueda:** `"Aún no hay registros en este nivel."` + botón `+ Nuevo ...`.
- **Vacío con búsqueda:** `"Ningún resultado coincide con tu búsqueda."` + `"Limpiar búsqueda"`.
- **Error:** alerta `role="alert"` con `"Reintentar"`.

### 3.4 Tarjeta inferior de Parroquia seleccionada y Slot de Hitos
Cuando hay una parroquia seleccionada, se muestra debajo de las 3 columnas una tarjeta (`--color-surface`, `--radius-lg`, `--shadow-card`):
- **Cabecera:** título de la parroquia (`El Sagrario`), contexto `Parroquia · Municipio {nombreMunicipio} · Estado {nombreEstado}` y botón secundario **Editar parroquia** (`edit`).
- **4 tarjetas KPI** (`grid-cols-2 md:grid-cols-4 gap-3`):
  1. `Hitos registrados` (`resumenHitos.total`, texto `--color-text`)
  2. `Disponibles` (`resumenHitos.disponibles`, texto `--color-hito-disponible`)
  3. `En restauración` (`resumenHitos.enRestauracion`, texto `--color-hito-restauracion`)
  4. `Clausurados` (`resumenHitos.clausurados`, texto `--color-hito-clausurado`)
- **Slot de integración (`03-hitos-patrimoniales`):** contenedor delimitado con borde discontinuo `--color-border-strong` y fondo `--color-bg`, mostrando icono `location_on` y mensaje `"El listado detallado y registro de hitos de esta parroquia se integrarán con el módulo de Hitos Patrimoniales (feature/03-hitos-patrimoniales)."`

### 3.5 Formularios y confirmaciones de División territorial

| Operación | Campos y validaciones | Errores manejados |
| --- | --- | --- |
| **Crear Estado** (modal `640 px`) | `Nombre del estado` (obligatorio, máx. 50) + **Municipios iniciales (`[RR-01]`)**: lista dinámica con al menos 1 input obligatorio (máx. 80 cada uno), botón `+ Agregar municipio` y botón quitar deshabilitado si solo queda 1. Rechaza nombres repetidos dentro de la lista (case-insensitive). | `400` bajo campo, `409` `"Ya existe un estado con ese nombre."` |
| **Editar Estado** (modal `480 px`) | `Nombre del estado` (obligatorio, máx. 50). | `400`, `404`, `409` |
| **Crear / Editar Municipio** (modal `480 px`) | `Estado` (`<select>` si edita, fijo en contexto si crea desde columna; obligatorio) + `Nombre del municipio` (obligatorio, máx. 80). | `400`, `409` `"Ya existe un municipio con ese nombre en este estado."` (y `409 RR-01` al mover último municipio) |
| **Crear / Editar Parroquia** (modal `480 px`) | `Municipio` (`<select>` o contexto; obligatorio) + `Nombre de la parroquia` (obligatorio, máx. 80). | `400`, `409` `"Ya existe una parroquia con ese nombre en este municipio."` |
| **Eliminar Estado / Municipio / Parroquia** (modal `480 px`, foco en botón seguro) | Texto de advertencia claro; si el servidor responde `409` (ej. `RR-01` último municipio del estado, o parroquias/hitos/rutas/competencias/guías asociados), mantiene el modal abierto mostrando el detalle en `role="alert"`. | `409`, `404` |

---

## 4. Pestaña 2 · Catálogo de horarios

### 4.1 Tabla (`DataTableComponent` con TanStack Table)
Datos de `GET /api/horarios`. Tamaño de página por defecto `20`, orden por defecto `diaSemana ASC` (lunes → domingo).

| Etiqueta | Campo API | Ordenable (`sortBy`) | Formato |
| --- | --- | --- | --- |
| Día | `diaSemana` | sí (`diaSemana`) | Texto capitalizado (`Lunes`, `Miércoles`, `Sábado`…) |
| Apertura | `horaApertura` | sí (`horaApertura`) | `HH:mm` (`--font-mono`) |
| Cierre | `horaCierre` | sí (`horaCierre`) | `HH:mm` (`--font-mono`) |
| Usos | `usos.total` | no | Píldora o resumen `"6 usos (3 hitos · 2 comercios · 1 parada)"` / `"Sin usos"` |
| Acciones | — | no | Botones icono **Editar** (`edit`) y **Eliminar** (`delete`, deshabilitado con `title`/`aria-label` explicativo si `usos.total > 0`) |

- **Filtros:** buscador `q` + `<select>` **Día de la semana** (`Todos`, `Lunes`…`Domingo`, enviando el valor con tildes `miércoles`/`sábado`) + botón primario **+ Nuevo horario**.

### 4.2 Modal de Horario (crear / editar, `480 px`)
- **Día de la semana (obligatorio):** `<select>` con los 7 días válidos (`lunes`, `martes`, `miércoles`, `jueves`, `viernes`, `sábado`, `domingo`).
- **Hora de apertura (obligatorio):** `<input type="time">` 24 h (`--font-mono`).
- **Hora de cierre (obligatorio):** `<input type="time">` 24 h (`--font-mono`).
- **Validación cliente (`[RR-03]`):** exige `horaApertura < horaCierre` (`"La hora de apertura debe ser anterior a la hora de cierre."`).
- **Errores servidor:** `409 Conflict` (`"Ya existe un horario registrado para ese día y franja horaria."`), `400 Bad Request`.
- **Eliminar horario:** modal de confirmación `480 px`; si `usos.total > 0`, el botón de fila aparece deshabilitado indicando `"Este horario está asignado a hitos, comercios o paradas."`

---

## 5. Accesibilidad (WCAG AA)
- Un solo `H1` en la página.
- Todo input/select tiene `<label>` visible, `(obligatorio)` cuando aplica, `aria-required="true"`, `aria-invalid` y `aria-describedby`.
- Anillo de foco visible `--color-focus` (`2 px` + `offset 2 px`).
- Modales con `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, tecla `Esc` para cerrar (cuando no está guardando) y retorno de foco.
- Ningún estado ni homonimia se comunica solo por color.
