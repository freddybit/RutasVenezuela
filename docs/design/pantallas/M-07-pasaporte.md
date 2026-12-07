# M-07 · Visitantes, Registro, Perfil de Accesibilidad y Pasaporte Turístico Digital

Fuente: mockup `[M-07]` (*Pasaporte Turístico Digital y Bitácora de Logros*, pág. 27 de `docs/RutasVenezuela_Grupo6.pdf`), `docs/specs/05-visitantes-y-pasaporte.md` (`D-26`) y `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).

---

## 1. Objetivo, roles y rutas

| | |
| --- | --- |
| Objetivo | Permitir el auto-registro de visitantes, la edición de su perfil de accesibilidad/emergencia, la consulta gamificada de su Pasaporte Turístico Digital (`[M-07]`) y la gestión administrativa de visitantes, rangos e insignias (`REQ-22`, `VA-01`, `REQ-31`). |
| Rutas | `/registro` (pública `noAuthGuard`), `/pasaporte` (`visitante`, `administrador`, `ente_publico`), `/perfil` (`visitante`), `/visitantes` (`administrador`). |
| Menú lateral (`ShellComponent`) | `visitante`: `MI CUENTA` → **Mi pasaporte** (`/pasaporte`, `badge`) y **Perfil y accesibilidad** (`/perfil`, `accessible`). `administrador`: `SEGURIDAD / COMUNIDAD` → **Visitantes y gamificación** (`/visitantes`, `group`) y **Pasaportes** (`/pasaporte`, `badge`). `ente_publico`: `PATRIMONIO` → **Pasaportes** (`/pasaporte`, `badge`). |

---

## 2. Vista 1 · `/registro` (`RegistroPageComponent`)

- Tarjeta centrada (`max-w-[560px]`) coherente con `/login`: cabecera de marca `RV`, título `"Crear cuenta de visitante"`, botón/enlace `"¿Ya tienes cuenta? Iniciar sesión"` → `/login`.
- Formulario reactivo en 2 columnas (`sm:grid-cols-2`) con los campos obligatorios de `visitante` + `perfil`:
  - `cedulaPasaporte` (`font-mono`), `grupoSanguineo` (`select` con `'A+'`..`'O-'`), `nombres`, `apellidos`, `paisOrigen`, `idiomaNativo`, `telefonoEmergencia` (`font-mono`), `especificacionesAccesibilidad` (textarea opcional, `col-span-2`), `contrasena` y `confirmarContrasena` (con toggle de visibilidad).
- Banner informativo destacando que al registrarse se abre automáticamente su **Pasaporte Turístico Digital** en rango **Novato**.
- Al enviar con éxito: guarda sesión y redirige a `/pasaporte?bienvenida=1`.

---

## 3. Vista 2 · `/pasaporte` (`PasaportePageComponent`, `[M-07]`)

- **Barra superior administrativa (solo `administrador` y `ente_publico`):**
  - Selector de visitante (`GET /api/visitantes?limit=100`) y sincronización con query param `?visitante=:id`.
  - Botón secundario **Recalcular pasaporte** (`sync`) solo para `administrador`.
- **Cabecera del pasaporte:**
  - Avatar con iniciales en `--color-primary`, nombre completo, código de pasaporte en `--font-mono`, fecha de apertura, badge de estado (`activo` verde / `inactivo` rojo).
  - 4 tarjetas KPI (`Sellos válidos`, `Insignias`, `Rutas completadas`, `Estados visitados`).
- **Barra de Rangos de Explorador:**
  - Progresión horizontal de los rangos (`Novato` → `Caminante` → `Explorador` → `Aventurero` → `Leyenda`) ordenados por `sellosMinimos`, marcando rangos alcanzados, resaltando el rango actual con acento `--color-accent` y mostrando `"Faltan N sellos para <Siguiente>"`.
- **Vitrina de Insignias + Tarjeta Lateral "Insignia más cercana":**
  - Filtros en cliente (`Todas` | `Obtenidas` | `En progreso`).
  - Cada tarjeta muestra icono Material Symbol o código visual, título, descripción, regla (`Categoría` / `Ruta`), estado y barra de progreso (`progresoActual / progresoObjetivo`).
  - Panel lateral con la insignia no obtenida más cercana y lista de hasta 5 hitos sugeridos faltantes con su parroquia/municipio/estado.
- **Bitácora de Sellos Presenciales (`DataTableComponent`):**
  - Columnas: `Hito` (ordenable `hito`), `Ubicación` (parroquia, municipio, `estado` ordenable), `Categorías` (chips), `Coordenadas 3D` (`lat, lng · elev m`, `--font-mono`), `Fecha y hora` (`DD/MM/YYYY HH:mm:ss` `--font-mono`, ordenable `fechaPaso`), `Estado` (`Válido` / `Invalidado`, ordenable `validado`).
  - Filtros de servidor: buscador `q`, select `validado` (`Todos` | `Válidos` | `Invalidados`), fechas `desde` / `hasta`, botón `Limpiar filtros`.

---

## 4. Vista 3 · `/perfil` (`PerfilVisitantePageComponent`, `REQ-22`)

- **Ficha resumen (solo lectura):** cédula/pasaporte (`font-mono`), nombre completo, grupo sanguíneo (badge médico), estado de cuenta, código de pasaporte y rango actual (con acceso directo a `/pasaporte`).
- **Formulario editable (`PATCH /api/visitantes/mi-perfil`):** `paisOrigen`, `idiomaNativo`, `telefonoEmergencia`, `especificacionesAccesibilidad` (destacado con icono `accessible`), y bloque opcional `"Cambiar contraseña"` (`nuevaContrasena` + confirmación).

---

## 5. Vista 4 · `/visitantes` (`VisitantesAdminPageComponent`, `REQ-22` + `REQ-31`)

Contenedor con `role="tablist"` y 3 pestañas accesibles:
1. **Visitantes:**
   - Botón primario **`+ Nuevo visitante`** (abre modal de creación).
   - Filtros de servidor: `q`, `estadoCuenta`, `grupoSanguineo`, checkbox `Con accesibilidad`.
   - `DataTableComponent`: `Cédula/Pasaporte` (`font-mono`), `Visitante`, `País / Idioma`, `Grupo sanguíneo`, `Accesibilidad`, `Pasaporte / Rango`, `Sellos` (derecha), `Estado`, `Acciones` (`Ver pasaporte`, `Editar`, `Activar/Desactivar` con modal de confirmación avisando sincronización `[RR-63]`).
2. **Rangos de explorador:**
   - Botón primario **`+ Nuevo rango`** y `DataTableComponent` (`Rango`, `Sellos mínimos`, `Pasaportes actuales`, `Acciones`: Editar, Eliminar; bloquea eliminar rango base `0`).
3. **Insignias turísticas:**
   - Botón primario **`+ Nueva insignia`**, filtro `tipoRegla` (`categoría` | `ruta`), y `DataTableComponent` (`Título`, `Tipo de regla`, `Condición`, `Visitantes con logro`, `Acciones`: Editar, Eliminar).
   - Modal de insignia alterna dinámicamente entre campos de categoría (`categoriaRequerida`, `cantidadSellos`) y selector de ruta activa (`idRutaTuristica`) cumpliendo `[RR-66]`.

---

## 6. Estados obligatorios y accesibilidad

- Todas las tablas y formularios muestran estado de carga (`aria-busy`, esqueletos en tabla), estado vacío diferenciando "sin registros" vs "sin coincidencias con filtros", banners de error (`role="alert"`) usando `extraerMensajeErrorHttp` con botón `Reintentar`, y botones con área táctil mínima (`min-h-11 md:min-h-9`).
