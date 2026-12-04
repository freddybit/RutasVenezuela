# Guías Turísticos y Comercios Aliados (`/guias`, `/comercios`, `/mi-guia`, `/mi-comercio`)

Fuente: `docs/specs/07-guias-y-comercios.md` (`REQ-23`, `REQ-24`, `REQ-09` `sirve`, `D-31`, `RR-52`, `RR-55`…`RR-58`), barra lateral de `[M-11]` (`CUENTA → Datos del comercio`, `docs/RutasVenezuela_Grupo6.pdf` pág. 33) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro").

---

## 1. Objetivo, roles y rutas

| Pantalla | Ruta Angular | Rol permitido | Entrada en barra lateral | Propósito |
| :--- | :--- | :--- | :--- | :--- |
| **Directorio y Gestión de Guías** | `/guias` | `administrador` (CRUD) · `ente_publico`, `visitante`, `guia`, `comercio` (solo lectura) | `INSTITUCIONES` (`admin`) / `PATRIMONIO` (`ente_publico`) / `EXPLORAR` (`visitante`) / `OPERACIÓN` (`guia`) / `MI COMERCIO` (`comercio`) → **Guías turísticos** (`tour`) | Consultar catálogo de guías por especialidad, idioma, zona o tarifa; para `administrador`, registrar, editar, gestionar rutas (`sirve`) y eliminar guías. |
| **Directorio y Gestión de Comercios** | `/comercios` | `administrador` (CRUD) · `ente_publico`, `visitante`, `guia`, `comercio` (solo lectura, sin `cuentaBancaria`) | Mismas secciones → **Comercios aliados** (`storefront`) | Consultar comercios aliados por categoría, día de atención y aforo con su ubicación 3D; para `administrador`, registrar, editar, gestionar horarios (`disponible`) y eliminar comercios. |
| **Datos del Guía (autogestión)** | `/mi-guia` | `guia` | `CUENTA` → **Datos del guía** (`badge`) | Consultar KPIs, editar datos operativos (`acreditación`, trayectoria, tarifa, especialidades, idiomas, zonas `trabaja`, contraseña) y auto-adscribirse/retirarse a rutas fijas activas (`sirve`). |
| **Datos del Comercio (`[M-11]`)** | `/mi-comercio` | `comercio` | `CUENTA` → **Datos del comercio** (`storefront`) | Materializa el ítem `CUENTA → Datos del comercio` de `[M-11]`: consultar KPIs, ver/ocultar cuenta bancaria, editar ficha comercial, ubicación 3D, horarios `disponible` y contraseña. |

---

## 2. Pantalla `/guias`

### 2.1 Layout y cabecera
- Migas de pan: `Directorio / Guías turísticos` (o `Instituciones / Guías turísticos` para `administrador`).
- Cabecera: `H1` **"Guías turísticos"**, subtítulo **"Profesionales acreditados, especialidades temáticas, idiomas, zonas de operación y rutas asignadas."** y botón primario **+ Nuevo guía** visible únicamente para `administrador`.

### 2.2 Filtros avanzados (sobre la tabla)
- Buscador `q` integrado en `DataTableComponent` (`"Buscar por RTN, licencia, acreditación, especialidad o idioma…"`).
- `<select>` **Especialidad** (`especialidad`) y **Idioma** (`idioma`) poblados desde `GET /api/guias/catalogos`.
- Cascada **Estado** → **Municipio** (`idEstado`, `idMunicipio`, vía `CatalogoTerritorialService`) para filtrar por zona `trabaja`.
- `<select>` **Ruta asignada** (`idRuta`, `rutasFijasActivas[]`).
- Inputs numéricos compactos: **Tarifa mín.** (`tarifaMin`), **Tarifa máx.** (`tarifaMax`) y **Trayectoria mín. (años)** (`aniosMin`).
- Botón **Limpiar filtros** cuando exista cualquier filtro activo.

### 2.3 Tabla (`DataTableComponent` con TanStack Table)
Datos de `GET /api/guias`. Tamaño de página por defecto `10`, orden por defecto `rtn ASC`.

| Etiqueta | Campo API | Ordenable (`sortBy`) | Formato |
| :--- | :--- | :--- | :--- |
| RTN | `rtn` | sí (`rtn`) | `--font-mono` peso 600 |
| Acreditación | `acreditacion` | sí (`acreditacion`) | Texto con truncado limpio y `title` completo |
| Trayectoria | `aniosTrayectoria` | sí (`aniosTrayectoria`) | `"N años"` en `--font-mono` `tabular-nums` |
| Tarifa / h | `tarifaHoraria` | sí (`tarifaHoraria`) | `"Bs. XX.XX"` en `--font-mono` `tabular-nums` |
| Rutas | `totalRutas` | sí (`totalRutas`) | `"N ruta(s)"` |
| Acciones | — | no | **Ver detalle** (`visibility`, todos); **Rutas `sirve`** (`route`), **Editar** (`edit`), **Eliminar** (`delete`) solo `administrador` |

*(Licencia, especialidades, idiomas, zonas `trabaja` y el listado de rutas se consultan en el modal **Ver detalle** para mantener la tabla limpia.)*

### 2.4 Modales en `/guias`
- **Detalle de guía (`640 px`):** RTN, licencia, acreditación, trayectoria, tarifa, chips de especialidades e idiomas, municipios `trabaja`, tabla/lista de rutas asignadas (`sirve`) y conteos operativos (`Experiencias`, `Credenciales validadas`, `Reportes`).
- **Crear / Editar guía (`720 px`):**
  - Identificación: `RTN` y `Código de licencia` (`--font-mono`, bloqueados en `readonly` al editar).
  - Perfil profesional: `Acreditación`, `Años de trayectoria (>= 0)`, `Tarifa horaria (>= 0)` y `Contraseña` (obligatoria al crear, opcional al editar).
  - Atributos multivaluados: editor de chips con sugerencias del catálogo para **Especialidades** e **Idiomas**.
  - **Zonas de operación (`trabaja`):** filtro por estado + checkboxes de municipios.
- **Gestionar rutas `sirve` (`640 px`):** muestra las zonas `trabaja` habilitadas y checklist filtrado exclusivamente a rutas fijas activas cuyo municipio pertenece a `trabaja`, con botón **Guardar adscripciones** (`PUT /api/guias/:id/rutas`).
- **Confirmación de baja (`480 px`):** alerta `role="alert"` dentro del modal si la API responde `409 Conflict` por dependencias en `experiencia_turistica`, `credencial_digital` o `reporte_ruta`.

---

## 3. Pantalla `/comercios`

### 3.1 Layout y cabecera
- Migas de pan: `Directorio / Comercios aliados` (o `Instituciones / Comercios aliados` para `administrador`).
- Cabecera: `H1` **"Comercios aliados"**, subtítulo **"Establecimientos habilitados, aforo, horarios de atención y georreferenciación 3D."** y botón primario **+ Nuevo comercio** visible únicamente para `administrador`.

### 3.2 Filtros avanzados
- Buscador `q` (`"Buscar por RIF, razón social, categoría o permiso sanitario…"`).
- `<select>` **Categoría comercial** (`categoriaComercial`, de `GET /api/comercios/catalogos`).
- `<select>` **Día de atención** (`diaSemana`: `lunes`…`domingo`).
- Input **Aforo mínimo** (`aforoMin >= 1`).

### 3.3 Tabla (`DataTableComponent` con TanStack Table)
Datos de `GET /api/comercios`. Orden por defecto `razonSocial ASC`.

| Etiqueta | Campo API | Ordenable (`sortBy`) | Formato |
| :--- | :--- | :--- | :--- |
| Razón social | `razonSocial` | sí (`razonSocial`) | Texto peso 500 |
| RIF | `rif` | sí (`rif`) | `--font-mono`, sin salto de línea (`J-40101371-1`) |
| Categoría | `categoriaComercial` | sí (`categoriaComercial`) | Texto capitalizado |
| Aforo | `aforo` | sí (`aforo`) | `"N pers."` en `--font-mono` |
| Horarios | `totalHorarios` | sí (`totalHorarios`) | `"N franja(s)"` o `"Sin horarios"` |
| Acciones | — | no | **Ver detalle** (`visibility`, todos); **Horarios** (`schedule`), **Editar** (`edit`), **Eliminar** (`delete`) solo `administrador` |

*(Permiso sanitario, coordenadas 3D, elementos co-ubicados, detalle de franjas horarias y `cuentaBancaria` para `administrador` se consultan en el modal **Ver detalle**.)*

### 3.4 Modales en `/comercios`
- **Detalle de comercio (`640 px`):** ficha completa, bloque de coordenadas 3D (`[RR-02]`) + elementos **co-ubicados** en la misma coordenada horizontal (hitos u otros comercios), franjas horarias `disponible`, conteos operativos y `Cuenta bancaria` visible únicamente para `administrador`.
- **Crear / Editar comercio (`720 px`):** RIF (`readonly` al editar), razón social, categoría comercial, aforo (`>= 1`), permiso sanitario, cuenta bancaria (`<= 20` chars), contraseña (obligatoria al crear, opcional al editar), bloque de coordenadas 3D (`latitud`, `longitud`, `elevacionSobreNivelMar`, `alturaDentroEstructura`) y constructor repetible de horarios semanales (`diaSemana`, `horaApertura`, `horaCierre` en `HH:mm`).
- **Gestionar horarios (`640 px`):** editor dedicado de franjas `disponible` (`PUT /api/comercios/:id/horarios`).
- **Confirmación de baja (`480 px`):** muestra mensaje `409 Conflict` si existen dependencias operativas.

---

## 4. Pantallas de autogestión (`/mi-guia` y `/mi-comercio`)

### 4.1 `/mi-guia` (`guia`)
- Migas de pan: `Cuenta / Datos del guía`.
- Cabecera con `RTN` y `Código de licencia` en badges `--font-mono` (inmutables) y **4 tarjetas KPI**: `Zonas asignadas`, `Rutas en servicio`, `Experiencias`, `Credenciales validadas`.
- **Panel Perfil Profesional (editable, `PATCH /api/guias/mi-perfil`):** acreditación, trayectoria, tarifa horaria, nueva contraseña opcional, chips de especialidades/idiomas y checklist de municipios `trabaja`.
- **Panel Itinerarios Asignados (`sirve`, `[REQ-09]`):**
  - Lista de rutas actualmente adscritas con botón **Ver ruta** (`/rutas/:id`) y botón **Retirarme** (`DELETE /api/guias/mi-perfil/rutas/:idRuta`).
  - Selector de **Rutas fijas activas disponibles** filtrado exclusivamente a las rutas cuyo municipio pertenece a las zonas `trabaja` del guía (`POST /api/guias/mi-perfil/rutas`).

### 4.2 `/mi-comercio` (`comercio`, `[M-11]`)
- Migas de pan: `Cuenta / Datos del comercio`.
- Cabecera con razón social y `RIF` en `--font-mono` (inmutable) + **3 tarjetas KPI**: `Horarios activos`, `Experiencias promocionales`, `Credenciales validadas`.
- **Panel Datos del Comercio (editable, `PATCH /api/comercios/mi-comercio`):** razón social, categoría comercial, aforo (`>= 1`), permiso sanitario, **Cuenta bancaria** con botón alternador mostrar/ocultar (`visibility` / `visibility_off`), nueva contraseña opcional, bloque de **Ubicación geográfica 3D** y editor de **Horarios de atención (`disponible`)**.

---

## 5. Estados comunes y accesibilidad
- Todos los cargadores muestran esqueletos con `aria-busy="true"`; errores de red/API (`400`, `403`, `404`, `409`) usan `role="alert"` con mensajes claros en español y botón `"Reintentar"` cuando aplique.
- Todo badge combina color + texto/icono (WCAG AA ≥ 4,5:1) y todo botón de acción incluye `aria-label` descriptivo (ej. `"Gestionar rutas de RTN-10037"`).
