# Entes Públicos Patrimoniales (`/entes` y `/mi-ente`)

Fuente: `docs/specs/02-territorio-y-entes.md` (`REQ-25`, `D-20`, `D-24`, `RR-52`, `RR-59`, `RR-60`), barra lateral de `[M-08]` / `[M-10]` (`docs/RutasVenezuela_Grupo6.pdf`) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro").

---

## 1. Objetivo, roles y rutas

| Pantalla | Ruta Angular | Rol permitido | Entrada en barra lateral | Propósito |
| --- | --- | --- | --- | --- |
| **Gestión de Entes Públicos** | `/entes` | `administrador` | `INSTITUCIONES` → **Entes públicos** (`account_balance`) | Listar, buscar, filtrar, crear, editar y eliminar entes públicos patrimoniales, sus credenciales (`perfil`) y sus competencias municipales. |
| **Datos del Ente (solo lectura)** | `/mi-ente` | `ente_publico` | `INSTITUCIÓN` → **Datos del ente** (`account_balance`) | Permitir al funcionario del ente público autenticado consultar su ficha institucional y los municipios bajo su competencia (`D-20`). |

---

## 2. Pantalla `/entes` (`administrador`)

### 2.1 Layout y cabecera
- Migas de pan: `Instituciones / Entes públicos`.
- Cabecera: `H1` **"Entes públicos patrimoniales"**, subtítulo **"Instituciones gubernamentales y fundaciones custodias con competencias municipales."** y botón primario **+ Nuevo ente público** a la derecha.
- Responsive: en escritorio tabla densa (`DataTableComponent`); en `< 768 px` tarjetas apiladas automáticamente sin scroll horizontal; panel de filtros colapsable o apilado en móvil.

### 2.2 Filtros avanzados (sobre la tabla)
- Buscador `q` integrado en `DataTableComponent` (`"Buscar por RIF, denominación, enlace o decreto…"`).
- `<select>` **Nivel territorial** (`nivelTerritorial`): `Todos`, `Nacional`, `Estadal`, `Municipal`.
- Selects en cascada **Estado** → **Municipio** (`idEstado`, `idMunicipio`, alimentados por `CatalogoTerritorialService`) para filtrar entes con competencia en esa jurisdicción.
- Botón **Limpiar filtros** cuando haya algún filtro activo.

### 2.3 Tabla (`DataTableComponent` con TanStack Table)
Datos de `GET /api/entes`. Tamaño de página por defecto `20`, orden por defecto `denominacion ASC`.

| Etiqueta | Campo API | Ordenable (`sortBy`) | Formato |
| --- | --- | --- | --- |
| RIF | `rif` | sí (`rif`) | `--font-mono`, sin salto de línea (`G-20004111-3`) |
| Denominación | `denominacion` | sí (`denominacion`) | Texto peso 500 |
| Nivel territorial | `nivelTerritorial` | sí (`nivelTerritorial`) | Badge píldora (`Nacional` azul info, `Estadal` ámbar warning, `Municipal` verde success) |
| Funcionario enlace | `funcionarioEnlace` | sí (`funcionarioEnlace`) | Texto |
| Decreto de adscripción | `decretoAdscripcion` | no | Texto truncado con `title` completo |
| Competencias | `totalCompetencias` | sí (`totalCompetencias`) | Botón/enlace `"N municipios"` que abre el modal de competencias |
| Acciones | — | no | Botones icono: **Competencias** (`map`), **Editar** (`edit`), **Eliminar** (`delete`) |

### 2.4 Modal Crear / Editar Ente Público (`640 px`, pantalla completa en móvil)
- **Identificación:**
  - `RIF (obligatorio)`: input `--font-mono` (ej. `G-20004111-3`, patrón `^[GJVECP]-\d{7,9}-\d$`). En **edición** aparece en modo solo lectura (`readonly`, fondo `--color-bg`) con ayuda: *"El RIF identifica legalmente al ente y no puede modificarse."*
  - `Denominación oficial (obligatorio)`: input texto, máx. `150` caracteres, con contador.
  - `Nivel territorial (obligatorio)`: `<select>` o radio buttons con `nacional`, `estadal`, `municipal` (`[RR-60]`).
- **Representación y respaldo legal:**
  - `Funcionario enlace (obligatorio)`: input texto, máx. `100`.
  - `Decreto de adscripción (obligatorio)`: input texto, máx. `150`.
- **Acceso (`perfil`):**
  - En **creación**: `Contraseña de acceso (obligatorio)`, máx. `50`, input con alternador `visibility`/`visibility_off`.
  - En **edición**: `Nueva contraseña (opcional)`, ayuda *"Déjala en blanco para conservar la contraseña actual."*
- **Competencias municipales (opcional en creación/edición):**
  - `<select>` **Filtrar por estado** + lista desplazable de checkboxes de municipios (muestra `Municipio — Estado` y contador `"N municipios seleccionados"`).
- **Errores esperados:** `400` bajo cada campo + resumen arriba del modal; `409 Conflict` (`"Ya existe un ente público con ese RIF o denominación."`).

### 2.5 Modal Gestionar Competencias (`640 px`)
- Se abre desde la columna **Competencias** o la acción `map` de una fila.
- Muestra el nombre y RIF del ente, filtro por `Estado`, buscador local por nombre de municipio y lista de checkboxes para marcar/desmarcar municipios, más chips con los municipios actualmente asignados.
- Botón **Guardar competencias** (`PUT /api/entes/:id/competencias`). Éxito: toast `"Competencias actualizadas."`

### 2.6 Confirmación de Baja (`480 px`)
- Título: `"¿Eliminar el ente público «{denominacion}»?"`
- Cuerpo: `"Se eliminarán el ente público, sus competencias municipales y su perfil de acceso. Esta acción no se puede deshacer."`
- Si el servidor devuelve `409 Conflict` (referencias en `reporte_ruta`), muestra alerta `role="alert"` dentro del modal explicando el bloqueo sin cerrar ni perder contexto.

---

## 3. Pantalla `/mi-ente` (`ente_publico`, solo lectura)

### 3.1 Layout y contenido
- Migas de pan: `Institución / Datos del ente`.
- Cabecera: `H1` con la **denominación oficial del ente** (`GET /api/entes/mi-ente`) + badge de `nivelTerritorial`.
- **Ficha institucional** (`--color-surface`, borde `--color-border`, `--radius-lg`):
  - `RIF institucional` (`--font-mono`)
  - `Nivel territorial` (etiqueta legible + badge)
  - `Funcionario designado como enlace`
  - `Decreto oficial de adscripción`
- **2 tarjetas KPI** (`grid-cols-1 sm:grid-cols-2 gap-4`):
  1. `Municipios bajo competencia` (`resumen.totalMunicipios`)
  2. `Hitos patrimoniales en competencia` (`resumen.totalHitosCompetencia`)
- **Sección "Municipios bajo competencia" (`D-20`):**
  - Buscador local + filtro por estado (útil cuando el ente tiene varios municipios como INATUR o MPPT).
  - Tabla responsiva (tarjetas en móvil) con columnas `Estado`, `Municipio` y `Hitos registrados`.
  - Estado vacío si aún no tiene municipios asignados: `"Este ente aún no tiene municipios de competencia registrados."`

---

## 4. Estados comunes y accesibilidad
- Carga con esqueletos + `aria-busy="true"`; errores de red o permisos (`403`/`404`) con `role="alert"` y botón `"Reintentar"`.
- Contraste WCAG AA en todos los badges (borde + texto + fondo con etiqueta textual, nunca solo color).
- Todos los botones de acción por fila incluyen el nombre del ente en `aria-label` (ej. `"Editar Ministerio del Poder Popular para el Turismo"`).
