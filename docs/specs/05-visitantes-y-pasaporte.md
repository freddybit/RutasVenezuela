# Spec 05: Visitantes, Registro Público, Perfil de Accesibilidad y Pasaporte Turístico Digital

- **Estado:** Completada
- **Rama Gitflow:** `feature/05-visitantes-y-pasaporte` *(nace de `develop`, `54c4997`)*
- **Requisitos cubiertos:** `REQ-22` (gestión CRUD de visitantes y auto-registro público), `VA-01` (Pasaporte Turístico Digital y gamificación), `REQ-31` (catálogo de rangos e insignias turísticas), reglas relacionales `RR-53`, `RR-54`, `RR-61`, `RR-62`, `RR-63`, `RR-64`, `RR-65`, `RR-66`, `RR-67` y `RR-69`
- **Mockups / Diseño:** `[M-07]` (*Pasaporte Turístico Digital y Bitácora de Logros*, `docs/design/pantallas/M-07-pasaporte.md`), sistema de diseño base (`docs/design/sistema-de-diseno.md`)
- **Responsable(s):** Gabriel Bracho

---

## 1. Objetivo y Alcance

### En alcance
Definir el contrato de base de datos, API NestJS y pantallas Angular para:
1. **Registro público y gestión CRUD de Visitantes (`[REQ-22]`, `D-26`):**
   - Auto-registro público en `/registro` (`POST /api/visitantes/registro`) que crea transaccionalmente `perfil` + `visitante`, dispara `[RR-62]` para abrir automáticamente `pasaporte_turistico` en rango inicial (`sellos_minimos = 0`), devuelve sesión activa e inicia sesión en `/pasaporte` con mensaje de bienvenida.
   - Perfil personal del visitante en `/perfil` (`GET/PATCH /api/visitantes/mi-perfil`): lectura de documento y datos médicos (`grupo_sanguineo`) junto con su código y rango de pasaporte; edición de `pais_origen`, `idioma_nativo`, `telefono_emergencia`, `especificaciones_accesibilidad` y cambio opcional de contraseña en `perfil`.
   - Consola administrativa de visitantes en `/visitantes` (`GET/POST/PATCH /api/visitantes`, `PATCH /api/visitantes/:id/estado`): tabla paginada en servidor con búsqueda y filtros (`estadoCuenta`, `grupoSanguineo`, `conAccesibilidad`), creación transaccional, edición administrativa y borrado lógico (`estado_cuenta = 'inactivo'`) sincronizado automáticamente con `pasaporte_turistico.estado_pasaporte` (`[RR-63]`).
2. **Pasaporte Turístico Digital (`[VA-01]`, `[M-07]`):**
   - Pantalla `/pasaporte` para `visitante` (su propio pasaporte), `administrador` y `ente_publico` (con selector de visitante y enlace directo desde `/visitantes`):
     - Ficha del pasaporte (`codigo_pasaporte`, `fecha_apertura`, `estado_pasaporte`) y 4 KPIs (`sellosValidos`, `insigniasObtenidas`, `rutasCompletadas`, `estadosVisitados`).
     - Barra de **Rangos de Explorador** ordenada por `sellos_minimos`, indicando rango actual y sellos faltantes para el siguiente.
     - Vitrina de **Insignias Turísticas** con estado (`Obtenida` / `En progreso`), cálculo de avance (`progresoActual` vs `progresoObjetivo`) y tarjeta **Insignia más cercana** con hitos sugeridos faltantes.
     - Bitácora paginada, ordenable y filtrable en servidor de sellos presenciales registrados (`GET /api/pasaporte/sellos`) con coordenadas 3D (`latitud`, `longitud`, `elevacion`, `altura`) y hora (`TIME(0)`).
     - Acción administrativa **Recalcular pasaporte** (`POST /api/pasaporte/visitantes/:idVisitante/recalcular`) que invoca `fn_recalcular_pasaporte_visitante(id_visitante)`.
3. **Catálogos de Gamificación (`[REQ-31]`):**
   - Gestión CRUD administrativa de `rango_explorador` (`[RR-61]`) e `insignia_turistica` (`[RR-66]`) integrada como pestañas en `/visitantes`, con lectura disponible para los roles autenticados (`GET /api/pasaporte/rangos` y `GET /api/pasaporte/insignias`).

### Explícitamente fuera de alcance
- **Estampado e invalidación antifraude de sellos (`paso`), cierre de `recorrido` y reseñas (`evaluacion_experiencia`):** pertenecen a `feature/12-recorridos-credenciales-y-resenas`.
- **Rutas turísticas fijas/dinámicas y favoritas (`[REQ-08]`, `[REQ-26]`, `[REQ-27]`):** pertenecen a `feature/08-rutas-turisticas`.
- **Reporte `[REP-01]` Expediente del Visitante y exportación PDF (`D-23`):** pertenece a `feature/14-reportes-pasaporte-y-rutas`.

---

## 2. Base de Datos y SQL Aplicable

### Tablas involucradas (`sql/create.sql`, `sql/alter.sql`, `sql/gabriel_bracho.sql`)
- **Escritura y lectura (autoría Gabriel Bracho):**
  - `visitante` (`id_visitante`, `cedula_pasaporte`, `nombres`, `apellidos`, `pais_origen`, `idioma_nativo`, `telefono_emergencia`, `grupo_sanguineo`, `especificaciones_accesibilidad`, `estado_cuenta` [`'activo' | 'inactivo'`], `id_perfil`).
  - `rango_explorador` (`id_rango_explorador`, `nombre_rango`, `sellos_minimos` >= 0 único).
  - `pasaporte_turistico` (`id_pasaporte_turistico`, `codigo_pasaporte`, `fecha_apertura`, `estado_pasaporte` [`'activo' | 'inactivo'`], `id_visitante` único `[RR-62]`, `id_rango_explorador`).
  - `insignia_turistica` (`id_insignia_turistica`, `titulo_insignia`, `descripcion`, `icono`, `tipo_regla` [`'categoría' | 'ruta'`], `categoria_requerida`, `cantidad_sellos`, `id_ruta_turistica`, `CHECK [RR-66]`).
  - `logro` (`id_logro`, `id_pasaporte_turistico`, `id_insignia_turistica`, `fecha_obtencion`).
- **Escritura en registro/cambio de clave (autoría Diego Mirabal):**
  - `perfil` (`id_perfil`, `contrasena` texto plano según `D-21`).
- **Solo lectura (contexto de pasaporte, bitácora y progreso):**
  - `paso`, `recorrido`, `hito`, `hito_categoria`, `ubicacion_geografica`, `parroquia`, `municipio`, `estado`, `ruta_turistica` (`nombre_recorrido`), `conforma`, `administrador` (verificación `[RR-69]` de cédula exclusiva).

### Blindaje SQL aplicado (`sql/gabriel_bracho_triggers.sql` y `sql/gabriel_bracho_seguridad.sql`)
- `trg_gestionar_pasaporte_visitante` (`[RR-62]`/`[RR-63]`) y `fn_recalcular_pasaporte_visitante(NUMERIC)` (`[RR-64]`/`[RR-67]`) operan con `SECURITY DEFINER SET search_path = public, pg_temp`.
- `trg_validar_estado_pasaporte` (`[RR-63]`) impide desincronización entre `pasaporte_turistico.estado_pasaporte` y `visitante.estado_cuenta`.
- `gabriel_bracho_triggers.sql` incorpora secuencia unificada `conforma ∪ usa` (`[RR-17]`/`[RR-19]`), validación `OLD`/`NEW` en `UPDATE` de FK (`[RR-05]`/`[RR-06]`/`[RR-15]`/`[RR-18]`), guardia de rutas fijas para `rv_visitante`, comparación por `DATE` en `[RR-47]` y precedencia de `dia_especial` en `[RR-36]`.
- `gabriel_bracho_seguridad.sql` aplica privilegios por columna (`rv_ente_publico`, `rv_visitante`, `rv_guia`, `rv_comercio`), protege `grupo_sanguineo` y `telefono_emergencia` frente a guías/comercios, y revoca escritura directa de `rv_visitante` sobre `pasaporte_turistico` y `logro`.

---

## 3. Contrato de API (Backend NestJS)

Prefijo global `/api`. Todas las rutas autenticadas usan `AuthBasicaGuard` + `RolesGuard` + `@Roles(...)`.

### 3.1 Módulo `VisitantesModule` (`/api/visitantes`)
1. `POST /api/visitantes/registro` *(público, sin guards, `201 Created`)*:
   - Body `CrearVisitanteDto`: `{ cedulaPasaporte, nombres, apellidos, paisOrigen, idiomaNativo, telefonoEmergencia, grupoSanguineo, especificacionesAccesibilidad?, contrasena }`.
   - Verifica unicidad de `cedulaPasaporte` contra `visitante` y `administrador` (`409 Conflict` si existe).
   - Inserta `perfil` + `visitante` en transacción; `[RR-62]` abre su pasaporte automáticamente.
   - Respuesta `{ visitante: VisitanteDetalle, sesion: { id, idPerfil, rol: 'visitante', nombre, subtitulo } }`.
2. `GET /api/visitantes/mi-perfil` (`visitante`) → `VisitanteDetalle`.
3. `PATCH /api/visitantes/mi-perfil` (`visitante`, `ActualizarMiPerfilDto`) → actualiza `paisOrigen`, `idiomaNativo`, `telefonoEmergencia`, `especificacionesAccesibilidad` y `nuevaContrasena` opcional en `perfil`.
4. `GET /api/visitantes` (`administrador`, `ente_publico`, `ConsultarVisitantesDto`) → `{ data: VisitanteResumen[], meta }` (`sortBy`: `apellidos` | `cedulaPasaporte` | `paisOrigen` | `estadoCuenta` | `rango` | `sellosValidos` | `id`; filtros: `q`, `estadoCuenta`, `grupoSanguineo`, `conAccesibilidad`).
5. `GET /api/visitantes/:id` (`administrador`, `ente_publico`) → `VisitanteDetalle`.
6. `POST /api/visitantes` (`administrador`, `CrearVisitanteDto`, `201 Created`) → `VisitanteDetalle`.
7. `PATCH /api/visitantes/:id` (`administrador`, `ActualizarVisitanteAdminDto`) → `VisitanteDetalle`.
8. `PATCH /api/visitantes/:id/estado` (`administrador`, `{ estadoCuenta: 'activo' | 'inactivo' }`) → `VisitanteDetalle` (dispara `[RR-63]`).

### 3.2 Módulo `PasaporteModule` (`/api/pasaporte`)
1. `GET /api/pasaporte/mi-pasaporte` (`visitante`) → `PasaporteCompleto`.
2. `GET /api/pasaporte/visitantes/:idVisitante` (`visitante` solo si `req.usuario.id === idVisitante`, `administrador`, `ente_publico`) → `PasaporteCompleto`.
3. `POST /api/pasaporte/visitantes/:idVisitante/recalcular` (`administrador`) → invoca `fn_recalcular_pasaporte_visitante($1)` y retorna `PasaporteCompleto`.
4. `GET /api/pasaporte/sellos` (`visitante` forzado a su `id`, `administrador`, `ente_publico`, `ConsultarSellosDto`) → `{ data: SelloBitacoraItem[], meta }` (`sortBy`: `fechaPaso` | `hito` | `estado` | `validado`; filtros: `q`, `idVisitante`, `idEstado`, `categoria`, `validado`, `desde`, `hasta`).
5. `GET /api/pasaporte/rangos` (todos los roles autenticados, `ConsultarRangosDto`) → `{ data: RangoExploradorCatalogoItem[], meta }`.
6. `POST /api/pasaporte/rangos`, `PATCH /api/pasaporte/rangos/:id`, `DELETE /api/pasaporte/rangos/:id` (`administrador`). No permite eliminar rango con `sellosMinimos === 0` ni rangos asignados en `pasaporte_turistico` (`409`).
7. `GET /api/pasaporte/insignias` (todos los roles autenticados, `ConsultarInsigniasDto`) → `{ data: InsigniaCatalogoItem[], meta }`.
8. `POST /api/pasaporte/insignias`, `PATCH /api/pasaporte/insignias/:id`, `DELETE /api/pasaporte/insignias/:id` (`administrador`). Valida `[RR-66]` y que `logro` no referencie la insignia al eliminar (`409`).
9. `GET /api/pasaporte/catalogos/rutas` (`administrador`) → `RutaCatalogoLigera[]` (`id`, `nombreRecorrido`, `estadoRuta`).

---

## 4. Pantallas Angular

- `/registro` (`noAuthGuard`) → `RegistroPageComponent` + enlace en `/login`.
- `/pasaporte` (`rolGuard`: `visitante`, `administrador`, `ente_publico`) → `PasaportePageComponent` (`[M-07]`).
- `/perfil` (`rolGuard`: `visitante`) → `PerfilVisitantePageComponent` (`[REQ-22]`).
- `/visitantes` (`rolGuard`: `administrador`) → `VisitantesAdminPageComponent` (3 pestañas: `Visitantes`, `Rangos de explorador`, `Insignias turísticas`).
- Menú lateral en `ShellComponent` habilitado para estos ítems.

---

## 5. Criterios de Aceptación (AI-TDD)

- [x] **CA-01:** `POST /api/visitantes/registro` crea `perfil` + `visitante`, dispara `[RR-62]` abriendo `pasaporte_turistico` en estado `'activo'` con rango `'Novato'`, y devuelve `201` con `sesion`. Cédula duplicada en `visitante` o `administrador` devuelve `409 Conflict`.
- [x] **CA-02:** `GET /api/pasaporte/mi-pasaporte` devuelve ficha de pasaporte, rango actual, barra de rangos, KPIs, insignias con progreso real e insignia más cercana con hitos sugeridos faltantes.
- [x] **CA-03:** Un `visitante` que consulte `/api/pasaporte/visitantes/:otroId` recibe `403 Forbidden`; `administrador` y `ente_publico` pueden consultar cualquier pasaporte.
- [x] **CA-04:** `GET /api/pasaporte/sellos` y `GET /api/visitantes` devuelven `{ data, meta }` con paginado, ordenamiento por lista blanca y filtros avanzados en servidor.
- [x] **CA-05:** `PATCH /api/visitantes/mi-perfil` actualiza solo los campos permitidos del visitante y opcionalmente la contraseña en `perfil`, dejando inmutable `cedulaPasaporte` y `estadoCuenta`.
- [x] **CA-06:** `PATCH /api/visitantes/:id/estado` aplica borrado/activación lógica (`'inactivo'` / `'activo'`) y el trigger `[RR-63]` sincroniza automáticamente `pasaporte_turistico.estado_pasaporte`.
- [x] **CA-07:** El CRUD de rangos (`[RR-61]`) e insignias (`[RR-66]`) valida reglas de negocio, rechaza duplicados (`409`) y bloquea la eliminación si existen pasaportes o logros asociados (`409`).
- [x] **CA-08:** `POST /api/pasaporte/visitantes/:id/recalcular` ejecuta `fn_recalcular_pasaporte_visitante` y devuelve el pasaporte actualizado.
- [x] **CA-09:** Las pantallas `/registro`, `/pasaporte`, `/perfil` y `/visitantes` implementan estados de carga, vacío, error y permisos.
- [x] **CA-10:** `npm run build`, `npm run lint` y `npm test` pasan en backend y frontend, y la verificación contra Supabase confirma `[RR-62]`, `[RR-63]` y `fn_recalcular_pasaporte_visitante`.
