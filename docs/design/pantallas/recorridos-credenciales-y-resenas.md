# Diseño UI · Recorridos, Credenciales Digitales y Reseñas (`/pasaporte`, `/credenciales`, `/validar-credencial`, `/resenas`)

Fuente: `docs/specs/12-recorridos-credenciales-y-resenas.md` (`D-28`) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).

---

## 1. Objetivo, roles y navegación

| | |
| --- | --- |
| Objetivo | Completar la experiencia operativa del visitante y los puntos de control: estampar/auditar sellos presenciales (`paso`), cerrar recorridos completados (`recorrido`), emitir/cancelar credenciales digitales (`REQ-16`), validar y canjear pases en sitio (`REQ-17`, `REQ-29`) y gestionar reseñas verificadas con moderación (`REQ-21`). |
| Rutas | `/pasaporte`, `/rutas/:id` (ampliaciones), `/credenciales`, `/validar-credencial`, `/resenas`. |
| Menú lateral (`ShellComponent`) | `visitante`: `MI CUENTA` → **Mis credenciales** (`/credenciales`, `qr_code_2`) y **Mis reseñas** (`/resenas`, `reviews`).<br>`guia`: `OPERACIÓN` → **Validar credencial** (`/validar-credencial`, `qr_code_scanner`) y **Reseñas** (`/resenas`).<br>`comercio`: `MI COMERCIO` → **Validar credencial** (`/validar-credencial`, `qr_code_scanner`) y **Reseñas** (`/resenas`).<br>`administrador` / `ente_publico`: acceso a **Credenciales** (`/credenciales`, admin), **Validar credencial** (`/validar-credencial`, admin) y **Reseñas** (`/resenas`, admin y ente público). |

---

## 2. Vista 1 · Ampliaciones en `/pasaporte` y `/rutas/:id`

- **Cabecera de `/pasaporte`:** botón primario **`+ Estampar sello`** para `visitante` y `administrador`, con modal para seleccionar hito disponible (marcando los ya sellados como deshabilitados) y fecha/hora opcionales.
- **Bitácora de sellos (`DataTableComponent`):** columna de acción **`Invalidar`** para `administrador` y `ente_publico` sobre sellos con `validado = true`, abriendo modal de confirmación lógica que explica el recálculo automático de rango e insignias (`[RR-67]`).
- **Sección Progreso y Cierre de Recorridos (`DataTableComponent`):**
  - Columnas: `Ruta`, `Ubicación`, `Dificultad`, `Avance` (`hitosSellados / hitosTotales · porcentaje%`), `Estado` (`Completado` / `En progreso`), `Fecha de cierre` (mono), y `Acciones` (**`Completar recorrido`** para `visitante` cuando `completado = false`, con tooltip o alerta de `[RR-47]` si faltan sellos).
  - En `/rutas/:id`: botón **`Completar recorrido`** en la tarjeta de cobertura cuando el visitante tiene `100%` de hitos sellados y el recorrido aún no está cerrado.

---

## 3. Vista 2 · `/credenciales` (`CredencialesPageComponent`)

- **Cabecera:** título contextual (`Mis credenciales digitales` / `Gestión de credenciales`), botón primario **`+ Emitir credencial`** (`visitante` y `administrador`).
- **Filtros en servidor:** buscador `q` (`300 ms`), select **Estado** (`emitido`, `canjeado`, `cancelado`, `vencido`), select **Tipo de destino** (`hito`, `experiencia`), rango de fechas `desde` / `hasta`, y selector de visitante (solo `administrador`).
- **Tabla (`DataTableComponent`):** columnas `Código` (mono `CRED-...`), `Destino` (hito pagado o experiencia + tipo), `Titular` (visible para admin), `Fecha y hora` (mono), `Beneficiarios` (mono), `Monto` (mono derecha), `Estado` (badge semántico: Azul `emitido`, Verde `canjeado`, Neutro `cancelado`, Ámbar `vencido`), `Canje / Validador`, y `Acciones` (`Cancelar pase` para titular/admin si `emitido`; `Marcar vencida` para admin si `emitido`).
- **Modal `+ Emitir credencial`:** radio/selector **Hito pagado** (`libre_acceso = false`, mostrando horarios vigentes en `cuenta_con`) vs. **Experiencia promocional** (mostrando rango de vigencia, cupo máximo y precio unitario), más `fechaCredencial`, `horaCredencial`, `cantidadBeneficiarios` y `montoAbonado`.

---

## 4. Vista 3 · `/validar-credencial` (`ValidarCredencialPageComponent`)

- **Bloque Verificador en Punto de Control:**
  - Buscador principal por `codigo_credencial` (`CRED-...`) con botón **Verificar código**.
  - Tarjeta de resultado con semáforo de estado:
    - Verde (`Válida para canje`), Ámbar (`Ya canjeada` / `Vencida`), Rojo (`Cancelada` / `No corresponde a tu experiencia` / `Código no encontrado`).
    - Ficha del titular destacando `especificacionesAccesibilidad` con icono `accessible` (`aria-label`).
    - Detalle del destino, horarios autorizados del día o promotor responsable, y sección colapsable/lista de **Promociones vigentes asociadas (`REQ-29`)**.
    - Botón primario **`Confirmar canje`** (para `guia` y `comercio` cuando `puedeCanjear = true`), con campo opcional avanzado de **Fecha/hora de canje** para facilitar pruebas de defensa sobre fechas programadas y horarios `[RR-36]`.
- **Historial de Canjes (`DataTableComponent`):** tabla paginada de solo lectura con las credenciales validadas por el usuario en sesión (o todas para `administrador`), sin botones de edición ni borrado por trazabilidad de auditoría.

---

## 5. Vista 4 · `/resenas` (`ResenasPageComponent`)

- **Cabecera:** título `Reseñas y Evaluaciones de Experiencia`, botón primario **`+ Nueva reseña`** para `visitante`.
- **Filtros en servidor:** buscador `q`, select **Destino** (`Hitos` / `Rutas`), select **Calificación mínima** (`1★`…`5★`), select **Estado** (`Visibles` / `Ocultas por moderación`, visible para admin/ente o en `Mis reseñas`), y checkbox **`Solo mis reseñas`** (`visitante`).
- **Tabla / Tarjetas (`DataTableComponent`):** columnas `Código` (mono `RES-...`), `Destino` (hito o ruta + badge de tipo), `Visitante`, `Calificación` (estrellas + número mono), `Seguridad` (`1..5` mono), `Opinión` (resumen legible), `Fecha`, `Estado` (`Visible` verde / `Oculta por moderación` rojo), y `Acciones`:
  - `Editar` (solo `visitante` autor original).
  - `Ocultar` / `Restaurar` (solo `administrador` con modal de confirmación de moderación lógica).
- **Modal de Reseña (`Crear / Editar`):** selector de destinos elegibles (hitos con sello válido o rutas completadas sin reseña previa), calificación (`1..5`), índice de seguridad (`1..5`) y área de texto para la opinión (`5`–`1000` caracteres).

---

## 6. Estados obligatorios y accesibilidad

- Todas las vistas manejan explícitamente estado **cargando** (`aria-busy` / esqueleto en tarjetas + loader de `DataTableComponent`), **vacío** (diferenciando sin datos de sin coincidencias con filtros), **error** (`role="alert"` con mensajes legibles de triggers `RR-xx` y botón `Reintentar`) y **sin permisos** (acciones ocultas según rol).
- Todo modal cierra con tecla `Escape` (`@HostListener`) y botón `Cancelar`; todo `<label>` se vincula mediante `for`/`id` o envolviendo al control para cumplir `@angular-eslint/template/label-has-associated-control`.
