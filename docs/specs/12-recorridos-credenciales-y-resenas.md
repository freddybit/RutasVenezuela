# Spec 12: Recorridos, Credenciales Digitales, Sellos Presenciales y Reseñas Verificadas

- **Estado:** Completada
- **Rama Gitflow:** `feature/12-recorridos-credenciales-y-resenas` *(nace de `develop`, `f647ecf`)*
- **Requisitos cubiertos:** `REQ-16` (emisión, billetera y cancelación lógica de credenciales digitales), `REQ-17` (validación y canje unívoco en punto de control por guía o comercio), `REQ-29` (verificación de autenticidad y consulta de promociones vigentes asociadas al destino), `REQ-20` (estampado inmutable de sellos presenciales `paso`, auditoría antifraude `validado = FALSE` y cierre de `recorrido`), `REQ-21` (evaluaciones de experiencia verificadas, edición por autor y moderación lógica), más reglas relacionales `RR-18`, `RR-31`…`RR-37`, `RR-46`, `RR-47`, `RR-49`…`RR-51`, `RR-64`, `RR-67`
- **Mockups / Diseño:** `docs/design/pantallas/recorridos-credenciales-y-resenas.md` y sistema de diseño base (`docs/design/sistema-de-diseno.md`)
- **Responsable(s):** Gabriel Bracho

---

## 1. Objetivo y Alcance

### En alcance
Definir el contrato completo de API NestJS y pantallas Angular sobre las tablas, triggers y privilegios ya desplegados y verificados en Supabase (`sql/gabriel_bracho.sql`, `sql/gabriel_bracho_triggers.sql` y `sql/gabriel_bracho_seguridad.sql`), sin cambios adicionales en SQL:

1. **Estampado, Auditoría Antifraude de Sellos y Cierre de Recorridos (`[REQ-20]`, `[RR-18]`, `[RR-46]`, `[RR-47]`, `[RR-64]`, `[RR-67]`):**
   - Ampliación de `PasaporteModule` (`/api/pasaporte`) para permitir:
     - Consultar hitos sellables (`GET /api/pasaporte/catalogos/hitos-sellables`).
     - Estampar un sello presencial inmutable en `paso` (`POST /api/pasaporte/sellos`) por `visitante` (propio) o `administrador` (soporte/demo), disparando automáticamente `trg_paso_actualizar_pasaporte` → `fn_recalcular_pasaporte_visitante`.
     - Invalidar un sello por auditoría antifraude (`PATCH /api/pasaporte/sellos/:idPaso/invalidar` → `validado = FALSE`, sin `DELETE` físico) por `administrador` o `ente_publico`, disparando la revocación de logros que dejen de cumplirse (`[RR-67]`).
     - Listar recorridos con cobertura real del visitante (`GET /api/pasaporte/recorridos`) y marcar una ruta como completada (`POST /api/pasaporte/recorridos/:idRuta/completar`), validado por `trg_validar_recorrido_completado` (`[RR-47]`) y actualizando `ruta_turistica.recorridos_realizados` (`[RR-18]`) e insignias de tipo `'ruta'`.
   - En frontend: ampliar `/pasaporte` (`+ Estampar sello`, acción `Invalidar sello` para admin/ente en la bitácora y sección de `Recorridos` con `Completar recorrido`) y agregar acceso rápido `Completar recorrido` en `/rutas/:id` cuando la cobertura del visitante alcance el 100%.

2. **Credenciales Digitales y Canje en Punto de Control (`[REQ-16]`, `[REQ-17]`, `[REQ-29]`, `[RR-31]`…`[RR-37]`):**
   - Nuevo módulo `CredencialesModule` (`/api/credenciales`):
     - Billetera y catálogo paginado/ordenable/filtrable en servidor (`GET /api/credenciales`), adaptada por rol (`visitante` ve sus pases; `guia` y `comercio` ven las validadas por su perfil o vinculadas a sus experiencias; `administrador` ve todas).
     - Catálogo de destinos emisibles (`GET /api/credenciales/catalogos/destinos`): hitos no gratuitos (`libre_acceso = FALSE` con sus horarios en `cuenta_con`) y experiencias promocionales vigentes.
     - Emisión (`POST /api/credenciales`) con código único `CRED-YYYY-NNNN` en estado `'emitido'`, validada por `[RR-31]` (XOR hito vs. experiencia), `[RR-32]` y `[RR-37]` (cupo y rango de fechas de vigencia).
     - Cancelación lógica (`PATCH /api/credenciales/:id/cancelar` → `'cancelado'` solo desde `'emitido'`, por titular o admin) y marcado como vencida (`PATCH /api/credenciales/:id/vencer` → `'vencido'` por admin).
     - Verificación en punto de control (`GET /api/credenciales/verificar/:codigo` para `guia`, `comercio`, `administrador`): retorna titular (con `especificacionesAccesibilidad`), destino, horarios aplicables, bandera `puedeCanjear` + motivo de bloqueo y promociones vigentes asociadas (`[REQ-29]`).
     - Canje unívoco (`POST /api/credenciales/:codigo/canjear` para `guia` y `comercio`): resuelve `id_perfil` desde `guia` o `comercio` usando `req.usuario.id` (según `D-22`), actualiza a `'canjeado'` con `id_perfil_valida` y `fecha_hora_canje`, haciendo cumplir `[RR-34]`, `[RR-35]` y `[RR-36]` (con `fechaHoraCanje` opcional en DTO para pruebas sobre fechas programadas).
   - En frontend: pantallas `/credenciales` (`CredencialesPageComponent`) y `/validar-credencial` (`ValidarCredencialPageComponent`) habilitadas en `ShellComponent`.

3. **Evaluaciones de Experiencia / Reseñas Verificadas (`[REQ-21]`, `[RR-49]`…`[RR-51]`):**
   - Nuevo módulo `ResenasModule` (`/api/resenas`):
     - Listado paginado/ordenable/filtrable en servidor (`GET /api/resenas`), donde `visitante`, `guia` y `comercio` ven reseñas con `estado_resenia = 'visible'` (además de las propias para el visitante cuando filtra `mias=true`), y `administrador` / `ente_publico` ven también las moderadas.
     - Destinos elegibles para opinar (`GET /api/resenas/elegibles` para `visitante`): hitos con sello válido sin reseña previa y rutas completadas sin reseña previa.
     - Emisión verificada (`POST /api/resenas` para `visitante`): XOR estricto `idHito` vs. `idRutaTuristica` (`[RR-49]`), `calificacion` e `indiceSeguridad` `1..5` (`[RR-50]`), `codigo_resenia` único `RES-YYYY-NNNN` y validación en PostgreSQL (`[RR-51]`).
     - Edición por el autor (`PATCH /api/resenas/:id` para `visitante` dueño, sin permitir alterar destino).
     - Moderación por borrado lógico (`PATCH /api/resenas/:id/moderar` exclusivo de `administrador`, cambiando `estado_resenia` entre `'oculta por moderación'` y `'visible'`, alineado exactamente con `sql/gabriel_bracho_seguridad.sql`).
   - En frontend: pantalla `/resenas` (`ResenasPageComponent`) habilitada en `ShellComponent`.

### Explícitamente fuera de alcance
- **Reportes PDF (`[REP-01]`, `[REP-02]`, `[REP-03]`, `[REP-09]`):** pertenecen a `feature/14-reportes-pasaporte-y-rutas` y `feature/15-reportes-infraestructura-y-liquidacion`.
- **CRUD de `experiencia_turistica` (`REQ-13`…`REQ-15`):** pertenece a `feature/10-experiencias-promocionales` (Freddy Fernández); aquí solo se consultan en lectura para emisión, canje y promociones (`REQ-29`).

### Decisión propuesta (`D-28`) para registrar en `docs/decisiones.md`
1. **Resolución de `id_perfil_valida` y moderación de reseñas alineada con `gabriel_bracho_seguridad.sql`:**
   - En `POST /api/credenciales/:codigo/canjear`, dado que `D-22` almacena en `req.usuario.id` la PK del actor (`id_guia` o `id_comercio`) mientras `credencial_digital.id_perfil_valida` referencia `perfil.id_perfil`, el servicio resuelve el `id_perfil` desde la tabla `guia` o `comercio` antes de ejecutar el `UPDATE` atómico `WHERE estado_pase = 'emitido'`.
   - `PATCH /api/resenas/:id/moderar` queda restringido a `administrador` para corresponder 1:1 con los privilegios ya definidos en `sql/gabriel_bracho_seguridad.sql` (donde `rv_administrador` posee `UPDATE` sobre `evaluacion_experiencia` y `rv_ente_publico` posee solo lectura sobre reseñas y `UPDATE (validado)` sobre `paso`), evitando modificar scripts SQL en esta feature.
2. **Integración de `paso` y `recorrido` en `PasaporteModule` y módulos propios para `CredencialesModule` y `ResenasModule`:**
   - Ampliar `PasaporteModule` (`/api/pasaporte/sellos`, `/api/pasaporte/recorridos`) reutilizando el cálculo de rangos, logros e insignia más cercana ya existente, y crear módulos dedicados `CredencialesModule` (`/api/credenciales`) y `ResenasModule` (`/api/resenas`).

---

## 2. Base de Datos y SQL Aplicable

- **Tablas bajo propiedad directa (Gabriel Bracho):**
  - `credencial_digital` (`id_credencial_digital`, `codigo_credencial`, `fecha_credencial`, `hora_credencial`, `monto_abonado`, `cantidad_beneficiarios`, `estado_pase`, `id_visitante`, `id_hito`, `id_experiencia_turistica`, `id_perfil_valida`, `fecha_hora_canje`).
  - `paso` (`id_paso`, `id_visitante`, `id_hito`, `fecha_paso`, `hora_paso`, `validado`).
  - `recorrido` (`id_recorrido`, `id_visitante`, `id_ruta_turistica`, `fecha_completado`, `completado`).
  - `evaluacion_experiencia` (`id_evaluacion_experiencia`, `codigo_resenia`, `calificacion`, `indice_seguridad`, `fecha_emision`, `opinion`, `verificacion`, `estado_resenia`, `id_visitante`, `id_hito`, `id_ruta_turistica`).
- **Tablas relacionadas (solo lectura y actualización derivada por trigger):**
  - `visitante`, `hito`, `hito_categoria`, `cuenta_con`, `horario`, `parroquia`, `municipio`, `estado`, `ubicacion_geografica`, `ruta_turistica` (contador `recorridos_realizados` por `[RR-18]`), `conforma`, `experiencia_turistica`, `comercio`, `guia`, `pasaporte_turistico`, `rango_explorador`, `insignia_turistica`, `logro`.
- **Triggers y privilegios ya activos en Supabase (`sql/gabriel_bracho_triggers.sql` y `sql/gabriel_bracho_seguridad.sql`):**
  - `trg_validar_credencial_digital` (`[RR-32]`, `[RR-35]`, `[RR-36]` con precedencia de `dia_especial`, `[RR-37]`).
  - `trg_validar_recorrido_completado` (`[RR-47]`) y `trg_actualizar_recorridos_realizados` (`[RR-18]`, `SECURITY DEFINER`).
  - `trg_validar_evaluacion_experiencia` (`[RR-51]`).
  - `trg_paso_actualizar_pasaporte` y `trg_recorrido_actualizar_pasaporte` → `fn_recalcular_pasaporte_visitante(id_visitante)` (`[RR-64]`, `[RR-67]`, `SECURITY DEFINER`).
  - No se requieren cambios en `sql/*.sql`.

---

## 3. Contrato de API (Backend NestJS)

Todos los endpoints usan prefijo global `/api`, `AuthBasicaGuard` + `RolesGuard` + `@Roles(...)`, DTOs validados con `class-validator` y mapeo de errores PostgreSQL (`23505` → `409`, `23503`/`23514`/`P0001` → `400`).

### 3.1 Ampliación de `PasaporteModule` (`/api/pasaporte`)

1. `GET /api/pasaporte/catalogos/hitos-sellables` (`visitante`, `administrador`, query opcional `idVisitante`) → lista de hitos no cerrados permanentemente (`id`, `nombre`, `parroquia`, `municipio`, `estado`, `estadoOperativo`, `categorias[]`, `yaSellado`).
2. `POST /api/pasaporte/sellos` (`visitante`, `administrador`, `201 Created`):
   - Body (`CrearSelloDto`): `{ idHito, idVisitante?, fechaPaso?, horaPaso? }` (para `visitante` siempre usa `req.usuario.id`).
   - Verifica existencia del hito (`404`) y rechaza si `estado_operativo === 'cerrado permanentemente'` (`400`).
   - Inserta en `paso (..., validado = true)` y devuelve `{ sello, pasaporteActualizado }`. Si ya existe sello en ese hito (`uq_paso_clave`), responde `409 Conflict`.
3. `PATCH /api/pasaporte/sellos/:idPaso/invalidar` (`administrador`, `ente_publico`):
   - Marca `paso.validado = FALSE` sin borrado físico; `trg_paso_actualizar_pasaporte` recalcula rango y revoca logros que dejen de cumplirse. Devuelve `{ id, validado: false, mensaje }`.
4. `GET /api/pasaporte/recorridos` (`visitante`, `administrador`, `ente_publico`):
   - Paginado en servidor (`sortBy`: `ruta` | `completado` | `fechaCompletado` | `avance`, `order`, `q`, `idVisitante`, `completado`: `'true' | 'false'`).
   - Devuelve `{ data: RecorridoResumenItem[], meta }` con `idRuta`, `nombreRecorrido`, `municipio`, `estado`, `nivelDificultad`, `hitosTotales`, `hitosSellados`, `porcentajeAvance`, `completado`, `fechaCompletado`, `hitosFaltantes[]`.
5. `POST /api/pasaporte/recorridos/:idRuta/completar` (`visitante`):
   - Body opcional (`CompletarRecorridoDto`): `{ fechaCompletado?: string }` (por defecto `NOW()`).
   - Inserta o actualiza `recorrido` con `completado = TRUE`; `trg_validar_recorrido_completado` (`[RR-47]`) valida que todos los hitos de la ruta tengan sello válido. Devuelve `{ recorrido, pasaporteActualizado }`.

### 3.2 Nuevo `CredencialesModule` (`/api/credenciales`)

6. `GET /api/credenciales` (`visitante`, `guia`, `comercio`, `administrador`):
   - Paginado en servidor (`sortBy`: `fechaCredencial` [default] | `codigo` | `montoAbonado` | `estadoPase` | `fechaHoraCanje`, `order`, `q`, `estadoPase`, `tipoDestino`: `'hito' | 'experiencia'`, `desde`, `hasta`, `idVisitante` [admin]).
   - `visitante` queda restringido a sus propias credenciales; `guia` y `comercio` ven las validadas por su `id_perfil` o asociadas a sus experiencias.
7. `GET /api/credenciales/catalogos/destinos` (`visitante`, `administrador`):
   - Devuelve `{ hitosPagados, experienciasVigentes }` con horarios en `cuenta_con` o cupo/vigencia/precio/guía/comercio.
8. `POST /api/credenciales` (`visitante`, `administrador`, `201 Created`):
   - Body (`CrearCredencialDto`): `{ idHito?, idExperienciaTuristica?, fechaCredencial, horaCredencial, cantidadBeneficiarios, montoAbonado, idVisitante? }` (XOR estricto `idHito` vs. `idExperienciaTuristica`).
   - Genera `codigo_credencial` único (`CRED-YYYY-NNNN`), inserta con `estado_pase = 'emitido'`, disparando `[RR-31]`, `[RR-32]` y `[RR-37]`.
9. `PATCH /api/credenciales/:id/cancelar` (`visitante`, `administrador`):
   - Solo el titular (o admin) puede cancelar (`estado_pase = 'cancelado'`), y únicamente si está en `'emitido'` (`409` si ya fue canjeada/cancelada/vencida).
10. `PATCH /api/credenciales/:id/vencer` (`administrador`):
    - Marca una credencial en estado `'emitido'` como `'vencido'` (`409` si no está en `'emitido'`).
11. `GET /api/credenciales/verificar/:codigo` (`guia`, `comercio`, `administrador`):
    - Busca por `codigo_credencial` (`UPPER(TRIM(:codigo))`, `404` si no existe).
    - Devuelve datos de la credencial, titular (sin columnas médicas sensibles cuando consulta guía/comercio), destino, horarios del hito o responsables de experiencia, `puedeCanjear`, `motivoBloqueo` y promociones vigentes asociadas (`[REQ-29]`).
12. `POST /api/credenciales/:codigo/canjear` (`guia`, `comercio`, HTTP `200`):
    - Body opcional (`CanjearCredencialDto`): `{ fechaHoraCanje?: string }` (por defecto `NOW()`).
    - Resuelve `id_perfil` desde `guia` o `comercio` según `req.usuario`, verifica estado `'emitido'` (`409` si ya está canjeada/cancelada/vencida) y actualiza `estado_pase = 'canjeado'`, `id_perfil_valida`, `fecha_hora_canje` dentro de transacción controlada (`[RR-34]`, `[RR-35]`, `[RR-36]`).

### 3.3 Nuevo `ResenasModule` (`/api/resenas`)

13. `GET /api/resenas` (todos los roles autenticados):
    - Paginado en servidor (`sortBy`: `fechaEmision` [default] | `calificacion` | `indiceSeguridad` | `estado`, `order`, `q`, `tipoDestino`: `'hito' | 'ruta'`, `calificacionMin`, `estado`: `'visible' | 'oculta por moderación'`, `mias`: `'true'`).
    - `visitante`, `guia` y `comercio` solo ven reseñas `'visible'` (o también las propias del visitante si consulta `mias=true`). `administrador` y `ente_publico` pueden consultar ambos estados.
14. `GET /api/resenas/elegibles` (`visitante`):
    - Devuelve `{ hitos, rutas }` pendientes de reseñar para los cuales el visitante ya tiene sello válido o recorrido completado (`[RR-51]`).
15. `POST /api/resenas` (`visitante`, `201 Created`):
    - Body (`CrearResenaDto`): `{ idHito?, idRutaTuristica?, calificacion (1..5), indiceSeguridad (1..5), opinion (min 5, max 1000) }`.
    - Genera `codigo_resenia` (`RES-YYYY-NNNN`), `verificacion = true`, `estado_resenia = 'visible'`, validado por `trg_validar_evaluacion_experiencia` (`[RR-51]`).
16. `PATCH /api/resenas/:id` (`visitante` autor original, `403` si pertenece a otro):
    - Actualiza `calificacion`, `indiceSeguridad`, `opinion`.
17. `PATCH /api/resenas/:id/moderar` (`administrador`):
    - Body (`ModerarResenaDto`): `{ estadoResenia: 'visible' | 'oculta por moderación' }` (borrado lógico sin `DELETE`).

---

## 4. Pantallas Angular (`features/pasaporte/`, `features/credenciales/`, `features/resenas/`)

- **Ampliación `/pasaporte` (`PasaportePageComponent`) y `/rutas/:id` (`RutaDetallePageComponent`):**
  - En `/pasaporte`: botón **`+ Estampar sello`** (`visitante`/`administrador` con modal selector de hito y fecha/hora opcionales), acción **`Invalidar sello`** (`administrador`/`ente_publico` con confirmación lógica en la bitácora) y nueva sección paginada **Progreso y cierre de recorridos** con botón **`Completar recorrido`** (`visitante`, mostrando cobertura y feedback claro si `[RR-47]` falla).
  - En `/rutas/:id`: botón **`Completar recorrido`** en la tarjeta de cobertura del visitante cuando `cobertura.porcentajeAvance === 100 && !cobertura.recorridoCompletado`.
- **`/credenciales` (`CredencialesPageComponent`):** billetera y gestión de credenciales (`DataTableComponent`, filtros en servidor, modal **+ Emitir credencial**, acciones `Cancelar` y `Marcar vencida` para admin).
- **`/validar-credencial` (`ValidarCredencialPageComponent`):** verificador por código `CRED-...`, ficha del titular con accesibilidad y promociones vigentes (`REQ-29`), confirmación de canje con fecha/hora opcional para pruebas y tabla paginada de historial de canjes.
- **`/resenas` (`ResenasPageComponent`):** catálogo paginado/ordenable/filtrable de reseñas verificadas, modal **`+ Nueva reseña`** / **`Editar`** y acción de **`Moderar`** (`Ocultar` / `Restaurar`) para administrador.
- Habilitar en `ShellComponent` y `app.routes.ts`: `/credenciales` (`visitante`, `administrador`), `/validar-credencial` (`guia`, `comercio`, `administrador`) y `/resenas` (todos los roles autenticados).

---

## 5. Criterios de Aceptación (AI-TDD)

- [x] **CA-01:** `POST /api/pasaporte/sellos` inserta en `paso`, dispara `fn_recalcular_pasaporte_visitante()` actualizando rango/insignias y responde `409 Conflict` si el visitante intenta sellar el mismo hito dos veces (`uq_paso_clave`).
- [x] **CA-02:** `PATCH /api/pasaporte/sellos/:id/invalidar` (`administrador` o `ente_publico`) marca `validado = FALSE` sin eliminar físicamente la fila y revoca insignias cuyo requisito deje de cumplirse (`[RR-67]`); un `visitante` recibe `403`.
- [x] **CA-03:** `POST /api/pasaporte/recorridos/:idRuta/completar` rechaza con `400 Bad Request` (`[RR-47]`) si faltan sellos válidos en los hitos de la ruta y, al completarse, marca `completado = TRUE`, incrementa `recorridos_realizados` (`[RR-18]`) y otorga insignias de ruta.
- [x] **CA-04:** `POST /api/credenciales` emite credenciales únicas con `estado_pase = 'emitido'`; rechaza hitos de libre acceso (`[RR-32]`) y excesos de cupo o fechas fuera de vigencia en experiencias (`[RR-37]`).
- [x] **CA-05:** `PATCH /api/credenciales/:id/cancelar` cambia a `'cancelado'` solo desde `'emitido'` y por su titular (o admin), devolviendo `409` si ya estaba canjeada/cancelada y `403` a otro visitante.
- [x] **CA-06:** `GET /api/credenciales/verificar/:codigo` y `POST /api/credenciales/:codigo/canjear` permiten verificar autenticidad + promociones (`REQ-29`) y canjear unívocamente resolviendo `id_perfil`; un segundo canje responde `409`, un validador no autorizado recibe `400`/`403` (`[RR-35]`) y un hito fuera de horario responde `400` (`[RR-36]`).
- [x] **CA-07:** `POST /api/resenas` exige sello válido o recorrido completado (`[RR-51]`) y XOR hito/ruta (`[RR-49]`); un visitante solo puede editar sus propias reseñas (`PATCH /api/resenas/:id`, `403` a terceros).
- [x] **CA-08:** `PATCH /api/resenas/:id/moderar` (`administrador`) oculta o restaura reseñas mediante borrado lógico (`estado_resenia = 'oculta por moderación'`).
- [x] **CA-09:** Todas las tablas (`/pasaporte` sellos y recorridos, `/credenciales`, historial en `/validar-credencial` y `/resenas`) soportan paginado, ordenamiento por lista blanca y filtros/búsqueda en servidor (`{ data, meta }`).
- [x] **CA-10:** `npm run build`, `npm run lint` y `npm test` pasan sin errores en `rutas-venezuela-backend/` y `rutas-venezuela-frontend/`, y se validan los flujos críticos contra Supabase vivo.
