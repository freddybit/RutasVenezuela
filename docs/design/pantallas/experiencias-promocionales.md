# Experiencias Turísticas Promocionales y Promociones Vigentes (`/promociones`, `/experiencias`)

Fuente: `docs/specs/10-experiencias-promocionales.md` (`REQ-13`, `REQ-14`, `REQ-15`, `REQ-29` parte promociones, `D-32`, `RR-28`, `RR-29`), referencia lateral `MI COMERCIO → Experiencias promocionales` de `[M-11]` (`docs/RutasVenezuela_Grupo6.pdf`, pág. 33) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).

---

## 1. Objetivo, roles y accesos en `ShellComponent`

| Pantalla | Ruta Angular | Rol permitido | Entrada en barra lateral (`EXPERIENCIAS`) | Propósito |
| :--- | :--- | :--- | :--- | :--- |
| **Promociones vigentes** | `/promociones` | Todos (`administrador`, `ente_publico`, `visitante`, `guia`, `comercio`) — solo lectura global | `EXPERIENCIAS` → **Promociones vigentes** (`local_offer`) | Explorar toda la oferta nacional (inicia en vigentes con pestañas para ver programadas/vencidas, `[REQ-29]`). |
| **Gestión / Mis experiencias / En mi competencia** | `/experiencias` | `administrador` (CRUD total) · `comercio`, `guia` (`soloMias=true`, CRUD propio) · `ente_publico` (`competencia=mia`, solo lectura territorial) | `EXPERIENCIAS` → **Gestión de experiencias** (`administrador`) / **Mis experiencias** (`comercio`, `guia`) / **En mi competencia** (`ente_publico`) | Administrar las experiencias propias/totales (`[REQ-13]`…`[REQ-15]`) o auditar las de la jurisdicción del ente (`D-20`). |

---

## 2. Layout y cabecera

- **Migas de pan:** `Experiencias / Promociones vigentes`, `Experiencias / Gestión de experiencias` (`administrador`), `Experiencias / Mis experiencias` (`comercio`/`guia`) y `Experiencias / En mi competencia` (`ente_publico`).
- **Cabecera:** `H1` contextual y botón primario **`+ Nueva experiencia`** visible en `/experiencias` únicamente para `administrador`, `comercio` y `guia`.
- **Responsive (≥ 360 px):** cabecera apila título y botón primario en móvil; pestañas de vigencia y barra de filtros envuelven con controles táctiles mínimos `min-h-11 md:min-h-9` (`44 px` en móvil).

---

## 3. Pestañas de vigencia y consulta rápida `[REQ-29]`

1. **Pestañas segmentadas de vigencia (disponibles en `/promociones` y `/experiencias`):**
   - **`Promociones vigentes`** *(activa por defecto en `/promociones`)*, **`Todas`** *(activa por defecto en `/experiencias`)*, **`Programadas`** y **`Vencidas`**. En `/experiencias`, `comercio` y `guia` reciben `soloMias=true` automático y `ente_publico` recibe `competencia=mia` automático con banner informativo territorial.
2. **Panel compacto de consulta en ruta (`[REQ-29]`):**
   - Selectores directos de **Ruta turística** (`idRuta`) y **Hito incluido** (`idHito`), más input de **Código promocional** (`codigoPromocional`) y toggle **"Solo mis experiencias"** (visible para `comercio` y `guia`).
3. **Filtros avanzados adicionales (sobre la tabla):**
   - Buscador textual `q` integrado en `DataTableComponent` (`"Buscar por título, código promocional, ruta, comercio, guía o hito…"`).
   - Selects **Comercio aliado** (`idComercio`), **Guía responsable** (`idGuia`), cascada **Estado → Municipio** (`CatalogoTerritorialService`).
   - Inputs numéricos **Precio mín. (Bs.)**, **Precio máx. (Bs.)**, **Cupo mín.** y checkbox **"Solo con descuento"** (`conDescuento=true`).
   - Botón **Limpiar filtros** visible cuando haya filtros o pestaña distinta a la inicial.

---

## 4. Tabla principal (`DataTableComponent` con TanStack Table, `D-03`)

**5 columnas minimalistas** en la tabla principal (un dato conciso por celda). Tamaño de página por defecto `10`, orden por defecto en vigentes `fechaVencimiento ASC` y en catálogo general `fechaActivacion DESC`.

| Etiqueta | Campo API | Ordenable (`sortBy`) | Formato |
| :--- | :--- | :--- | :--- |
| Experiencia | `titulo` | sí (`titulo`) | Título limpio de la experiencia |
| Ruta | `nombreRecorrido` | no | Nombre de ruta vinculada |
| Precio | `precioTotal` | sí (`precioTotal`) | `"Bs. XX.XX"` |
| Vigencia | `fechaVencimiento` | sí (`fechaVencimiento`) | Estado (`Vigente`, `Programada`, `Vencida`) |
| Acciones | — | no | **Ver detalle** (`visibility`, todos); **Editar** (`edit`), **Finalizar vigencia** (`event_busy`, solo si `estadoVigencia === 'vigente'`) y **Eliminar** (`delete`) solo en `/experiencias` para `administrador` o titular (`comercio` dueño / `guia` dueño) |

*(El código promocional, porcentaje de descuento, rango completo de fechas, municipio, cupo máximo, descripción, comercio, guía, listado de hitos en `incluye` y métricas de `credencial_digital` viven en el modal **Ver detalle**.)*

---

## 5. Modales (`shared/` / `features/experiencias/`)

1. **Ver detalle (`680 px`):**
   - Cabecera con `titulo`, badge de vigencia y código promocional con botón **Copiar código**.
   - Tarjetas resumen: **Precio total consolidado** (con nota explícita: *"El precio total ya incluye el porcentaje de descuento aplicado"*), **Descuento**, **Cupo máximo por grupo**, **Ventana de activación y vencimiento**.
   - **Trazabilidad (`[REQ-15]`):** enlace navegable a `/rutas/:id` (`ruta.nombreRecorrido`), ficha del **Guía encargado** (`acreditacion`, `rtn`, `codigoLicencia`, indicador `sirve`) y **Comercio aliado** (`razonSocial`, `rif`, `categoriaComercial` — nunca muestra `cuentaBancaria`).
   - **Hitos incluidos (`incluye`, `[RR-28]`):** lista con enlace a `/hitos/:id`, estado operativo y orden dentro de `conforma` de la ruta.
   - **Conteos de credenciales:** total emitidas, activas, canjeadas y máximo de beneficiarios por pase, más acceso rápido para `visitante` a `/credenciales` (**Emitir credencial**) o para `guia`/`comercio` a `/validar-credencial`.
2. **Crear / Editar experiencia (`760 px`):**
   - **Identificación y vigencia (`[REQ-13]`, `[RR-29]`):** `Título *`, `Descripción`, `Código promocional` (opcional, mayúsculas, máx. 30), `Fecha de activación *` y `Fecha de vencimiento *` (`fechaVencimiento > fechaActivacion`).
   - **Condiciones comerciales (`[REQ-14]`, `[RR-29]`):** `Precio total (Bs.) *` (`>= 0`, con nota informativa de precio final consolidado), `Porcentaje de descuento (%) *` (`0..100`) y `Cupo máximo por grupo *` (`>= 1`).
   - **Vinculación estricta (`[REQ-15]`, `D-32`):**
     - Selector **Ruta turística fija activa ***: al seleccionar una ruta, filtra automáticamente:
       - **Guía turístico *** a los guías adscritos a esa ruta en `sirve` (si el usuario autenticado es `guia`, queda fijado a su propio perfil y solo se habilitan rutas donde esté adscrito en `sirve`);
       - **Hitos incluidos *** (`incluye`, mínimo 1 requerido por `[RR-28]`) al subconjunto de hitos pertenecientes a `conforma` de esa ruta (excluyendo hitos `'cerrado permanentemente'`).
     - Selector **Comercio aliado *** (pre-bloqueado al comercio autenticado cuando el rol es `comercio`).
   - En modo **Editar**, si existen credenciales en `credencial_digital`, muestra aviso informativo de los límites protegidos (cupo mínimo, rango de fechas y responsables `[RR-35]`/`[RR-37]`).
3. **Finalizar vigencia (`480 px`):**
   - Confirmación explícita para cerrar anticipadamente la promoción (`PATCH /api/experiencias/:id/finalizar`) sin borrar el historial; muestra alerta `role="alert"` si la API responde `409 Conflict` (por ejemplo, si hay credenciales `'emitido'` programadas para fechas futuras).
4. **Confirmar eliminación (`480 px`):**
   - Advierte borrado físico (`incluye` + `experiencia_turistica`) cuando no tiene credenciales; si la API responde `409 Conflict` por dependencias en `credencial_digital`, muestra la alerta `role="alert"` y ofrece el botón directo **Finalizar vigencia en su lugar**.

---

## 6. Estados obligatorios y accesibilidad (WCAG AA)

- **Carga:** filas esqueleto con `aria-busy="true"` en `DataTableComponent` y spinners deshabilitando botones durante mutaciones.
- **Vacío:** mensaje diferenciado cuando no existen experiencias/promociones vs cuando los filtros no arrojan coincidencias (con botón **Limpiar filtros**).
- **Error / Sin permisos:** alertas `role="alert"` con mensajes de `DatabaseExceptionFilter` en español y botón **Reintentar**; `rolGuard` protege rutas no autorizadas.
- **Accesibilidad:** contraste AA ≥ 4,5:1 (Paleta A `D-16`), badges con texto e icono/color, `<label for>` asociados a cada control, foco visible y cierre de modales con `Escape`.
