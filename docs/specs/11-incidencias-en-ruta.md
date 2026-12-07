# Spec 11: Reportes de Incidencias en Ruta y Gestión Institucional

- **Estado:** Completada (`D-33` registrada en `docs/decisiones.md`)
- **Rama Gitflow:** `feature/11-incidencias-en-ruta` *(nace de `develop`)*
- **Requisitos cubiertos:** `REQ-18` (Notificación de Incidencias Urbanas y Obstáculos en Vía), `REQ-19` (Ciclo de Vida, Verificación Institucional y Cierre de Incidencias), reglas relacionales `RR-38`…`RR-45`.
- **Mockups / Diseño:** Referencia sidebar `SUPERVISIÓN → Incidencias por validar` (`/incidencias`) habilitada en `ShellComponent` (`docs/RutasVenezuela_Grupo6.pdf`, `[M-09]`/`[M-10]`); especificación visual aprobada en `docs/design/pantallas/incidencias-en-ruta.md` sobre `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).
- **Responsable(s):** Freddy Fernández *(consumiendo `hito` de Gabriel Bracho, `infraestructura_fisica` de Diego Mirabal y `perfil`/`ente_publico`/`competencia` de Diego Mirabal)*.

---

## 1. Objetivo y Alcance

### En alcance
Definir el contrato completo de base de datos, API NestJS y pantallas Angular para la notificación ciudadana/institucional de incidencias en ruta y su ciclo de vida operativo:
1. **Notificación de Incidencias (`[REQ-18]`, `[RR-38]`…`[RR-40]`, `[RR-43]`, `[RR-44]`):**
   - Permitir a `visitante`, `guia` y `ente_publico` registrar reportes sobre un **hito** o un **tramo de vía** (`infraestructura_fisica`), exactamente uno de los dos (`[RR-39]`), con número correlativo exclusivo (`seq_numero_reporte`), fecha y hora de detección (`TIME(0)`), narrativa del evento y nivel de severidad (`'bajo'`, `'medio'`, `'crítico'`).
   - Los reportes generados por `visitante` o `guia` nacen obligatoriamente en estado `'preliminar'` sin `id_ente_verifica` (`[RR-44]`); los generados directamente por un `ente_publico` pueden iniciar en `'activo'` con `id_ente_verifica` y `fecha_resolucion` (`[RR-42]`).
2. **Ciclo de Vida Institucional (`[REQ-19]`, `[RR-41]`, `[RR-42]`, `[RR-44]`, `[RR-45]`):**
   - **Verificación (`preliminar` → `activo`):** un `ente_publico` ratifica o ajusta el `nivel_severidad`, asigna `fecha_resolucion` (`>= fecha_deteccion`) y registra `id_ente_verifica`.
   - **Prórroga justificada (`activo`):** el `ente_publico` extiende la resolución mediante `fecha_prorroga` (`> fecha_resolucion`) y `justificacion_prorroga` obligatoria (`[RR-41]`).
   - **Cierre oficial (`resuelto`):** el `ente_publico` marca el reporte como `'resuelto'` registrando `id_ente_cierra` (`[RR-45]`).
3. **Consulta y Filtrado Avanzado en Servidor (`D-03`):**
   - Tabla paginada, ordenable por columna y filtrable en servidor por `estadoOperativo` (`preliminar`, `activo`, `resuelto`), `nivelSeveridad` (`bajo`, `medio`, `crítico`), `tipoAfectado` (`hito` | `via`), `idHito`, `idVia`, `desde`/`hasta`, `competencia=mia` (`ente_publico`), `soloMios` y búsqueda textual `q`.
4. **Integridad y Seguridad en PostgreSQL (`sql/freddy_fernandez_triggers.sql` y `sql/freddy_fernandez_seguridad.sql`):**
   - Implementar triggers para `[RR-42]`, `[RR-43]` y `[RR-44]` (sin duplicar las restricciones `CHECK` ya activas en `sql/create.sql`).
   - Ampliar `sql/freddy_fernandez_seguridad.sql` con `GRANT`/`REVOKE` de mínimo privilegio sobre `reporte_ruta`, `seq_reporte_ruta`, `seq_numero_reporte`, `rv_app` y revocación Supabase a `anon`/`authenticated`.
5. **Interfaz Angular (`features/incidencias/`):**
   - Habilitar `/incidencias` en `ShellComponent` y `app.routes.ts`, con tabla limpia TanStack Table (`D-03`, máx. 5–6 columnas), modal de detalle completo y modales de reporte, verificación, prórroga y cierre.

### Explícitamente fuera de alcance
- **CRUD de `infraestructura_fisica` (`[REQ-10]`):** pertenece a `feature/09-red-vial-y-transporte` (Diego Mirabal); aquí `infraestructura_fisica` solo se consulta en lectura para seleccionar el tramo afectado.
- **Reporte `[REP-07]` Monitoreo de Vías e Infraestructura Crítica (`[M-09]`):** pertenece a `feature/15-reportes-infraestructura-y-liquidacion` (Diego Mirabal).
- **Modificación de `sql/create.sql`, `sql/alter.sql`, `sql/insert.sql` o scripts SQL de otros integrantes.**

### Decisiones aprobadas (`D-33`)
1. **Matriz de permisos por rol (`[REQ-18]`, `[REQ-19]`, `[RR-43]`):** lectura para los 5 roles autenticados (`administrador`, `ente_publico`, `visitante`, `guia`, `comercio`); creación (`POST /api/incidencias`) para `visitante`, `guia` y `ente_publico`; verificación, prórroga y cierre (`PATCH /:id/verificar`, `/:id/prorrogar`, `/:id/cerrar`) exclusivos de `ente_publico`.
2. **Competencia territorial del `ente_publico` (`D-20`) en hitos vs vías:** en hitos exige que la parroquia del hito pertenezca a un municipio en `competencia`; en vías (`infraestructura_fisica`), valida que exista al menos una ruta asociada mediante `se_despliega` → `ruta_turistica.id_municipio` dentro de `competencia` (o permite actuar si la vía no está asociada a ninguna ruta en `se_despliega`), devolviendo `403 Forbidden` si está fuera de competencia.
3. **Gestión de reportes `'activo'` vencidos (`[RR-42]`):** `fn_reporte_validar()` exige `CAST(COALESCE(NEW.fecha_prorroga, NEW.fecha_resolucion) AS DATE) >= CURRENT_DATE` cuando `NEW.estado_operativo = 'activo'`; se permite prorrogar un reporte activo ya vencido siempre que la nueva `fecha_prorroga >= CURRENT_DATE` y `> fecha_resolucion`; la UI muestra el badge `Vencido` cuando `estadoOperativo === 'activo'` y la fecha límite efectiva es anterior a `CURRENT_DATE`.
4. **Política de edición y borrado:** sin `DELETE` físico para preservar la auditoría institucional; se habilita `PATCH /api/incidencias/:id` para que el autor original (`id_perfil_genera`) pueda corregir únicamente `narrativaEvento` y `nivelSeveridad` mientras `estadoOperativo === 'preliminar'`.
5. **Diseño UI y accesos en `ShellComponent`:** habilitar `/incidencias` en `ShellComponent` para `ente_publico` (`SUPERVISIÓN → Incidencias por validar`), `visitante` (`EXPLORAR → Incidencias en ruta`), `guia` (`OPERACIÓN → Incidencias en ruta`) y `administrador` (`INSTITUCIONES → Incidencias en ruta`), con tabla limpia de 5 columnas (`DataTableComponent`) y detalle/acciones en modales.

---

## 2. Base de Datos y SQL Aplicable

### Tabla bajo propiedad de Freddy Fernández (`sql/create.sql:650-691`, `sql/freddy_fernandez.sql:214-255, 371-381`)
- **`reporte_ruta`:**
  - `id_reporte_ruta NUMERIC(10,0) NOT NULL DEFAULT nextval('seq_reporte_ruta')` (`PK`: `pk_reporte_ruta`)
  - `numero_reporte NUMERIC(10,0) NOT NULL DEFAULT nextval('seq_numero_reporte')` (`UNIQUE`: `uq_reporte_ruta_clave`)
  - `fecha_deteccion TIMESTAMP NOT NULL`
  - `hora_deteccion TIME(0) NOT NULL`
  - `fecha_resolucion TIMESTAMP`
  - `fecha_prorroga TIMESTAMP`
  - `justificacion_prorroga TEXT`
  - `narrativa_evento TEXT NOT NULL`
  - `estado_operativo VARCHAR(10) NOT NULL DEFAULT 'preliminar'`
  - `nivel_severidad VARCHAR(7) NOT NULL`
  - `id_perfil_genera NUMERIC(10,0) NOT NULL FK -> perfil(id_perfil)` (`fk_reporte_perfil_genera`)
  - `id_hito NUMERIC(10,0) FK -> hito(id_hito)` (`fk_reporte_hito`)
  - `id_infraestructura_fisica NUMERIC(10,0) FK -> infraestructura_fisica(id_infraestructura_fisica)` (`fk_reporte_via`)
  - `id_ente_verifica NUMERIC(10,0) FK -> ente_publico(id_ente_publico)` (`fk_reporte_ente_verifica`)
  - `id_ente_cierra NUMERIC(10,0) FK -> ente_publico(id_ente_publico)` (`fk_reporte_ente_cierra`)
- **Restricciones ya activas en DDL:**
  - `[RR-38]`, `[RR-39]` `chk_reporte_hito_xor_via CHECK (num_nonnulls(id_hito, id_infraestructura_fisica) = 1)`
  - `[RR-40]` `chk_reporte_severidad CHECK (nivel_severidad IN ('bajo', 'medio', 'crítico'))`
  - `[RR-40]` `chk_reporte_estado CHECK (estado_operativo IN ('preliminar', 'activo', 'resuelto'))`
  - `[RR-40]` `chk_reporte_fecha_resolucion CHECK (fecha_resolucion IS NULL OR fecha_resolucion >= fecha_deteccion)`
  - `[RR-41]` `chk_reporte_prorroga_justificada CHECK ((fecha_prorroga IS NULL) = (justificacion_prorroga IS NULL))`
  - `[RR-41]` `chk_reporte_prorroga_fecha CHECK (fecha_prorroga IS NULL OR (fecha_resolucion IS NOT NULL AND fecha_prorroga > fecha_resolucion))`
  - `[RR-42]` (parcial) `chk_reporte_activo_resolucion CHECK (estado_operativo <> 'activo' OR fecha_resolucion IS NOT NULL)`
  - `[RR-45]` `chk_reporte_resuelto_cierre CHECK ((estado_operativo = 'resuelto') = (id_ente_cierra IS NOT NULL))`

### Tablas externas consumidas (solo lectura)
- `perfil`, `visitante`, `guia`, `ente_publico`, `competencia` (autoría de generador y verificación/cierre institucional).
- `hito`, `parroquia`, `municipio`, `estado` (elemento afectado tipo hito y ubicación territorial).
- `infraestructura_fisica`, `se_despliega`, `ruta_turistica` (elemento afectado tipo vía; `RutasService` ya consulta `reporte_ruta` en `GET /api/rutas/:id`).

### Cambios SQL propuestos *(requieren aprobación en `D-33` antes de tocar `sql/`)*
1. **`sql/freddy_fernandez_triggers.sql`:**
   - `fn_reporte_validar()` (`BEFORE INSERT OR UPDATE ON reporte_ruta FOR EACH ROW`):
     - `[RR-43]`: verificar que `NEW.id_perfil_genera` corresponda a un `visitante`, `guia` o `ente_publico` (`ERRCODE = 'P0001'`).
     - `[RR-44]`: si `id_perfil_genera` es `visitante` o `guia`, exigir `(NEW.estado_operativo = 'preliminar') = (NEW.id_ente_verifica IS NULL)`; si es `ente_publico` y se inserta activo, exigir `NEW.id_ente_verifica IS NOT NULL`.
     - `[RR-42]` (parte temporal, según `D-33` #3): cuando `NEW.estado_operativo = 'activo'`, validar vigencia de `COALESCE(NEW.fecha_prorroga, NEW.fecha_resolucion)`.
2. **`sql/freddy_fernandez_seguridad.sql`:**
   - `rv_app`: `SELECT, INSERT, UPDATE, DELETE` en `reporte_ruta` y `USAGE` en `seq_reporte_ruta`, `seq_numero_reporte`.
   - `rv_visitante`, `rv_guia`: `SELECT, INSERT` en `reporte_ruta` y `USAGE` en `seq_reporte_ruta`, `seq_numero_reporte`.
   - `rv_ente_publico`: `SELECT, INSERT, UPDATE` en `reporte_ruta` y `USAGE` en `seq_reporte_ruta`, `seq_numero_reporte`.
   - `rv_administrador`, `rv_comercio`: `SELECT` en `reporte_ruta` *(ajustable según `D-33` #1)*.
   - Revocación de `fn_reporte_validar()` a `PUBLIC` y extensión del bloque Supabase (`anon`/`authenticated`).

---

## 3. Contrato de API (Backend NestJS — `IncidenciasModule`, `/api/incidencias`)

Arquitectura MSC (`src/modules/incidencias/`), ESM (imports `.js`), `AuthBasicaGuard` + `RolesGuard` + `@Roles(...)`, `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })` y `paginar()`.

1. `GET /api/incidencias/catalogos` — hitos (con parroquia/municipio/estado) y vías (`infraestructura_fisica`) para selects y filtros.
2. `GET /api/incidencias` — listado paginado/ordenable en servidor (`q`, `estadoOperativo`, `nivelSeveridad`, `tipoAfectado`: `'hito' | 'via'`, `idHito`, `idVia`, `desde`, `hasta`, `soloMios`, `competencia`: `'mia'`, `sortBy`: `'fechaDeteccion'` | `'numeroReporte'` | `'nivelSeveridad'` | `'estadoOperativo'` | `'fechaResolucion'` | `'id'`, `order`, `page`, `limit`). Devuelve `{ data: IncidenciaResumen[], meta }`.
3. `GET /api/incidencias/:id` — detalle completo (`IncidenciaDetalle`): datos del reporte, elemento afectado (`hito` o `via`), perfil generador (nombre y rol del actor sin datos sensibles), ente verificador, ente de cierre y bandera de vencimiento.
4. `POST /api/incidencias` (`visitante`, `guia`, `ente_publico`, HTTP `201`) — resuelve `id_perfil_genera` desde `req.usuario` (`D-22`), exige XOR `idHito` vs `idInfraestructuraFisica` (`[RR-39]`), severidad y narrativa; crea `'preliminar'` para visitante/guía (`[RR-44]`) o `'activo'` para `ente_publico` (dentro de su competencia territorial y con `fechaResolucion` obligatoria `>= CURRENT_DATE`).
5. `PATCH /api/incidencias/:id` (`visitante`, `guia`, `ente_publico`) — edición acotada de `narrativaEvento` y/o `nivelSeveridad` únicamente por el autor original (`id_perfil_genera`) mientras `estadoOperativo === 'preliminar'` (`409` en otro estado, `403` si otro usuario). Sin endpoint `DELETE` para preservar trazabilidad.
6. `PATCH /api/incidencias/:id/verificar` (`ente_publico`) — exige estado `'preliminar'` (`409`) y competencia territorial (`403`); pasa `'preliminar'` → `'activo'`, asigna `id_ente_verifica = idEnte`, `fechaResolucion` (`>= fecha_deteccion` y `>= CURRENT_DATE`) y opcionalmente ratifica/ajusta `nivelSeveridad`.
7. `PATCH /api/incidencias/:id/prorrogar` (`ente_publico`) — exige estado `'activo'` (`409`) y competencia territorial (`403`); registra `fechaProrroga` (`> fechaResolucion`, `> fechaProrroga` previa si existe y `>= CURRENT_DATE`) y `justificacionProrroga` obligatoria (`[RR-41]`).
8. `PATCH /api/incidencias/:id/cerrar` (`ente_publico`) — exige estado diferente de `'resuelto'` (`409`) y competencia territorial (`403`); pasa `'activo'` (o `'preliminar'`) → `'resuelto'`, registrando `id_ente_cierra = idEnte` (`[RR-45]`) y garantizando `id_ente_verifica`/`fecha_resolucion` si provenía de `'preliminar'`.

---

## 4. Especificación de Frontend (Angular + TanStack Table)

- **Ruta(s) Angular:** `/incidencias` (`IncidenciasPageComponent` lazy-loaded en `app.routes.ts`).
- **Integración en `ShellComponent`:** habilitar `/incidencias` para `ente_publico` (`SUPERVISIÓN → Incidencias por validar`), `visitante` (`EXPLORAR → Incidencias en ruta`), `guia` (`OPERACIÓN → Incidencias en ruta`) y `administrador` (`INSTITUCIONES → Incidencias en ruta`).
- **Tabla (`DataTableComponent`, TanStack Table, `D-03`):** 5 columnas limpias (`N.º`, `Afectado`, `Severidad`, `Estado`, `Acciones`), dejando narrativa, prórroga, fechas de resolución/detección y trazabilidad institucional en el modal **Ver detalle**.
- **Modales:** `Ver detalle`, `Reportar incidencia`, `Editar reporte preliminar`, `Verificar y activar`, `Registrar prórroga` y `Cerrar incidencia`.
- **Estados:** carga, vacío, error (`role="alert"`) y sin permisos (`403`).

---

## 5. Criterios de Aceptación y Pruebas (AI-TDD)

- [x] **CA-01:** `GET /api/incidencias` pagina, ordena por lista blanca y filtra en servidor (`estadoOperativo`, `nivelSeveridad`, `tipoAfectado`, `soloMios`, `competencia=mia`, `vencidos`, `q`).
- [x] **CA-02:** `POST /api/incidencias` exige XOR `idHito` vs `idInfraestructuraFisica` (`[RR-39]`), resuelve `id_perfil_genera` desde la sesión (`[RR-43]`) y asigna `'preliminar'` para `visitante`/`guia` (`[RR-44]`).
- [x] **CA-03:** `PATCH /:id`, `PATCH /:id/verificar`, `PATCH /:id/prorrogar` y `PATCH /:id/cerrar` cumplen `[RR-41]`, `[RR-42]`, `[RR-44]` y `[RR-45]`, así como la regla de competencia territorial aprobada en `D-33`.
- [x] **CA-04:** `sql/freddy_fernandez_triggers.sql` y `sql/freddy_fernandez_seguridad.sql` implementan `[RR-42]`…`[RR-44]` y privilegios mínimos para `reporte_ruta` y sus secuencias.
- [x] **CA-05:** `npm run build`, `npm run lint` y `npm test` pasan sin errores en backend (`38` archivos / `207` pruebas Vitest) y frontend (`36` archivos / `84` pruebas Vitest).

---

## 6. Desglose de Tareas (Orquestador → Workers)

0. [x] **Aprobación de spec y registro de `D-33`:** resolver las 5 decisiones pendientes y registrar `D-33` en `docs/decisiones.md`.
1. [x] **Diseño UI/UX (`uiux-designer`):** redactar `docs/design/pantallas/incidencias-en-ruta.md`.
2. [x] **BD/SQL (`backend-dev` + revisión):** ampliar `sql/freddy_fernandez_triggers.sql` y `sql/freddy_fernandez_seguridad.sql`.
3. [x] **Backend (`backend-dev`):** implementar `IncidenciasModule`, registrarlo en `AppModule` y crear pruebas Vitest.
4. [x] **Frontend (`frontend-dev`):** implementar `features/incidencias/`, habilitar `/incidencias` en `app.routes.ts` y `ShellComponent`, y crear pruebas Vitest.
5. [x] **Verificación (`Orquestador` + `docs-reviewer`):** `build`, `lint`, `test` y actualizar `docs/trazabilidad.md` y `docs/pendientes-por-feature.md`.
