# Pendientes y Deuda Técnica por Feature · RutasVenezuela

Documento vivo de seguimiento para registrar todo lo que queda pendiente, diferido o sujeto a ajuste posterior en cada feature del proyecto (Gitflow, SQL/BD, Backend, Frontend, Diseño UI/UX y Documentación).

---

## 1. Pendientes Transversales (Todo el Proyecto)

1. **Integración Gitflow (`feature/01-auth` → `develop`):**
   - *(Completado en `15b6bce`)* La rama `feature/01-auth` (`docs/specs/01-auth.md`, `D-22`, `D-23`, `docs/trazabilidad.md`, `AuthModule`, `/login`, guards y `ShellComponent` dinámico por rol) ya fue integrada en `develop`.
   - Revisar el cambio local sin commitear en `rutas-venezuela-frontend/angular.json` (clave `"analytics"` generada por Angular CLI: commitear o revertir).
2. **Registro de decisiones (`docs/decisiones.md`):**
   - *(Completado)* `D-24` (alcance aprobado de `02-territorio-y-entes` y separación de `01b-administradores`) ya quedó asentada en `docs/decisiones.md`.
   - *(Completado en `D-30`)* Mecanismo único de exportación a PDF en Angular para `D-23` definido mediante `jspdf` + `jspdf-autotable` (`PdfExportService`).
3. **Sincronización de la migración a `TIME(0)` y `paso.validado` en Supabase:**
   - La migración de las 8 columnas de hora pura de `TIMESTAMP` a `TIME(0)` **ya se aplicó** en los scripts SQL. Asimismo, `paso.validado BOOLEAN NOT NULL DEFAULT TRUE` ya quedó sincronizado en `sql/create.sql` (`D-25`) y aplicado en la instancia viva de Supabase.
4. **Orquestación local (`rutas-venezuela-backend/docker-compose.yml`):**
   - *(Completado en `D-25`)* Monta la cadena SQL completa `01`–`09` (`create.sql`, `alter.sql`, `insert.sql`, triggers de Freddy/Gabriel/Diego y seguridad de Freddy/Gabriel/Diego).
5. **Coherencia documental (`docs/trazabilidad.md`):**
   - Alinear el reparto vertical por dominio (`D-15`, secciones 2.4–2.6 de `docs/RutasVenezuela_Grupo6.pdf`) frente a la tabla visual de Fase 6 (pág. 38 del PDF, que mostraba reparto horizontal).

---

## 2. Resumen Ejecutivo por Feature

| Feature | Responsable | Estado | Spec | Diseño UI | Deuda SQL (Triggers / Seguridad) | Código (BE / FE) |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: |
| `00-arquitectura` | Equipo | Completada | Sí | `sistema-de-diseno.md` | Completo en `docker-compose.yml` (`01`–`09`, `D-25`) | Listo |
| `01-auth` | Diego / Equipo | Integrada en `develop` (`15b6bce`) | Sí | `login.md` | `diego_mirabal_seguridad.sql` (`dfe6f68`) + `guia`/`comercio` en `freddy_fernandez_seguridad.sql` | Listo |
| `01b-administradores` | Diego | Implementada en rama | Sí | M-01…M-04 | Rutinas existentes de Diego | Lista para revisión |
| `02-territorio-y-entes` | Diego | Integrada en `develop` (`eb156a7`) | Sí (`Completada`) | Sí (`M-05-territorio-y-horarios.md`, `entes-publicos.md`) | Completo en `diego_mirabal_*.sql` (`dfe6f68`) | Listo |
| `03-hitos-patrimoniales` | Gabriel | Implementada (`feature/03-hitos-patrimoniales`) | Sí (`Completada`) | Sí (`M-06-hitos-patrimoniales.md`, `M-05`) | Completo en `gabriel_bracho_*.sql` + `paso.validado` (`D-25`) | Listo |
| `04-cronogramas-culturales` | Freddy | Implementada (`feature/04-cronogramas-culturales`) | Sí (`Completada`) | `M-08-cronogramas.md` (cerrado `D-29`) | Aplicado y verificado en Supabase (`freddy_fernandez_*.sql`, `D-37`) | Listo |
| `05-visitantes-y-pasaporte` | Gabriel | Implementada (`feature/05-visitantes-y-pasaporte`) | Sí (`Completada`) | Sí (`M-07-pasaporte.md`) | Blindado y aplicado en Supabase (`gabriel_bracho_*.sql`, `D-26`) | Listo |
| `06-realidad-aumentada` | Diego | Implementada en rama | Sí | Spec 06 | Permisos existentes en `diego_mirabal_seguridad.sql` | Listo |
| `07-guias-y-comercios` | Freddy | Implementada (`feature/07-guias-y-comercios`) | Sí (`Completada`) | Sí (`guias-y-comercios.md`) | Triggers `D-31` y seguridad aplicados y verificados en Supabase (`D-37`) | Listo |
| `08-rutas-turisticas` | Gabriel | Implementada (`feature/08-rutas-turisticas`) | Sí (`Completada`) | Sí (`rutas-turisticas.md`) | Completo y activo en Supabase (`gabriel_bracho_*.sql`, `D-27`) | Listo |
| `09-red-vial-y-transporte` | Diego | Por iniciar | No | Pendiente | `RR-21`, `RR-23`, `RR-25` (+ cruce `RR-17`) + seguridad | No |
| `10-experiencias-promocionales` | Freddy | Implementada (`feature/10-experiencias-promocionales`) | Sí (`Completada`) | Sí (`experiencias-promocionales.md`) | `RR-28` + `precio_total >= 0` y seguridad aplicados y verificados en Supabase (`D-32`, `D-37`) | Listo |
| `11-incidencias-en-ruta` | Freddy | Implementada (`feature/11-incidencias-en-ruta`) | Sí (`Completada`) | Sí (`incidencias-en-ruta.md`) | `RR-42`…`RR-45`, `sp_*` y seguridad aplicados y verificados en Supabase (`D-33`, `D-37`) | Listo |
| `12-recorridos-credenciales-y-resenas` | Gabriel | Implementada (`feature/12-recorridos-credenciales-y-resenas`) | Sí (`Completada`) | Sí (`recorridos-credenciales-y-resenas.md`) | Completo en `gabriel_bracho_*.sql` (`D-28`) | Listo |
| `13-reportes-cobertura-e-historial` | Freddy | Implementada (`feature/13-reportes-cobertura-e-historial`) | Sí (`Completada`) | Sí (`reportes-cobertura-e-historial.md`) | Consultas solo lectura (`D-23`, `D-30`, `D-35`; sin cambios en `sql/`) | Listo |
| `14-reportes-pasaporte-y-rutas` | Gabriel | Implementada (`feature/14-reportes-pasaporte-y-rutas`) | Sí (`Completada`) | Sí (`reportes-pasaporte-y-rutas.md`) | Consultas solo lectura (`D-23`, `D-30`) | Listo |
| `15-reportes-infraestructura-y-liquidacion` | Diego | Parcial (REP-07 integrado, REP-08 en rama de feature) | Parcial | REP-07 y REP-08 implementados, REP-09 pendiente | Consultas sobre vistas/tablas + decisión PDF (`D-23`) | No |

---

## 3. Detalle de Qué Falta por Feature

### `feature/00-arquitectura` (Equipo Grupo 6)
- **Estado:** Completada y mergeada en `develop`.
- **Pendiente:**
  - Montar en `rutas-venezuela-backend/docker-compose.yml` los scripts `gabriel_bracho_triggers.sql`, `gabriel_bracho_seguridad.sql` y, cuando existan, `diego_mirabal_triggers.sql` y `diego_mirabal_seguridad.sql`.
  - Reflejar `D-23` y `D-24` en `docs/specs/00-arquitectura.md` si se actualiza la referencia de decisiones.

### `feature/01-auth` (Diego Mirabal / Equipo)
- **Estado:** Integrada en `develop` (`15b6bce`).
- **Pendiente:**
  - **Seguridad SQL (`GRANT SELECT` para `rv_app`):** `sql/diego_mirabal_seguridad.sql` y `sql/freddy_fernandez_seguridad.sql` (`guia`/`comercio`) ya incluyen `rv_app`; pendiente aplicar la última versión en Supabase si la API conecta con ese rol restringido. *(Gabriel ya otorgó `SELECT` sobre `visitante`.)*
  - **Menú lateral (`ShellComponent`):** falta agregar la sección `INSTITUCIÓN → Datos del ente` (`/mi-ente`) para `ente_publico` (se incorpora en `feature/02-territorio-y-entes`).
  - **Alcance separado:** `[VA-03]` / `[REQ-33]` (CRUD de `administrador`, `[M-01]`…`[M-04]`) quedó fuera y pasa a `feature/01b-administradores`.

### `feature/diego-01b-administradores` (Diego Mirabal)

- **Cubre:** VA-03, REQ-33 y M-01 a M-04. Revisión e integración en develop pendientes.
- **Implementación:** especificación 01b, diseño M-01-04, módulo NestJS y ruta Angular /administradores. Las operaciones utilizan las tablas y rutinas SQL existentes de Diego.
- **Seguridad:** guardas por rol y procedimiento de baja con ejecutor y objetivo. El procedimiento elimina el perfil junto con la cuenta.

### `feature/02-territorio-y-entes` (Diego Mirabal)
- **Cubre:** `[REQ-01]`, `[REQ-25]`, catálogos de `D-18`, `D-20`, parte superior de `[M-05]`, `horario`, `ente_publico`, `competencia`, `perfil`.
- **Estado:** Implementada en `feature/02-territorio-y-entes` (`docs/specs/02-territorio-y-entes.md`, `D-24`).
- **Pendiente (fuera del alcance de esta feature / para fases siguientes):**
  - **Deuda SQL (en entrega SQL de Diego):** crear `sql/diego_mirabal_triggers.sql` (`[RR-01]` estado con ≥ 1 municipio, `[RR-52]` exclusividad de `perfil`) y `sql/diego_mirabal_seguridad.sql` (`GRANT`/`REVOKE` sobre `estado`, `municipio`, `parroquia`, `horario`, `perfil`, `ente_publico`, `competencia`).
  - **Integración con `03-hitos-patrimoniales`:** conectar el slot inferior de `/territorio` con el módulo de hitos patrimoniales y ejecutar pruebas E2E contra PostgreSQL real una vez aplicados los triggers de Diego.
  - **Integración posterior:** conectar la tabla de hitos en el slot inferior de `/territorio` cuando se implemente `feature/03-hitos-patrimoniales`.

### `feature/03-hitos-patrimoniales` (Gabriel Bracho)
- **Cubre:** `[REQ-02]`, `[REQ-03]`, mitad inferior de `[M-05]`, `[M-06]`, filtro `competencia=mia` (`D-18`, `D-20`, `D-25`), tablas `ubicacion_geografica`, `hito`, `hito_categoria`, `cuenta_con`.
- **Estado:** Implementada en `feature/03-hitos-patrimoniales` (`docs/specs/03-hitos-patrimoniales.md`, `docs/design/pantallas/M-06-hitos-patrimoniales.md`, `HitosModule`, `features/hitos/`, integración `HitosParroquiaPanelComponent` en `/territorio`).
- **Pendiente:**
  - Ejecutar prueba E2E contra PostgreSQL/Supabase vivo (`CA-14`) validando en runtime los triggers `[RR-05]`, `[RR-06]`, `[RR-12]` y privilegios `GRANT`/`REVOKE`.

### `feature/04-cronogramas-culturales` (Freddy Fernández)
- **Cubre:** `[VA-02]`, `[REQ-04]`, `[REQ-32]`, `[M-08]`, `D-05`, `D-17`, `D-18`, `D-29`, tablas `cronograma`, `actividad`.
- **Estado:** Implementada en `feature/04-cronogramas-culturales` (`docs/specs/04-cronogramas-culturales.md`, `docs/design/pantallas/M-08-cronogramas.md` §12 cerrado, `CronogramasModule`, `features/cronogramas/`, accesos desde `ShellComponent`, `/hitos` y `/hitos/:id`).
- **SQL y entrega:** Triggers, `sp_finalizar_cronograma`, `sp_cancelar_actividad` y seguridad aplicados y verificados en Supabase (`D-37`, `sql/pruebas_freddy_fernandez_triggers.sql` y `sql/pruebas_freddy_fernandez_seguridad.sql`); documentado en `docs/segunda-entrega-freddy-fernandez.md`.

### `feature/05-visitantes-y-pasaporte` (Gabriel Bracho)
- **Cubre:** `[REQ-22]`, `[VA-01]`, `[REQ-31]`, `[M-07]`, auto-registro `/registro` (`D-26`), tablas `visitante`, `perfil`, `rango_explorador`, `pasaporte_turistico`, `insignia_turistica`, `logro`.
- **Estado:** Implementada en `feature/05-visitantes-y-pasaporte` (`docs/specs/05-visitantes-y-pasaporte.md`, `docs/design/pantallas/M-07-pasaporte.md`, `VisitantesModule`, `PasaporteModule`, `/registro`, `/pasaporte`, `/perfil`, `/visitantes`).
- **SQL:** Triggers y seguridad de Gabriel (`sql/gabriel_bracho_triggers.sql`, `sql/gabriel_bracho_seguridad.sql`) blindados (`SECURITY DEFINER`, secuencia unificada `conforma ∪ usa`, privilegios por columna) y cargados en Supabase.
- **Pendiente (en features posteriores):**
  - Estampado/invalidación de sellos (`paso`), cierre de `recorrido` y reseñas en `feature/12-recorridos-credenciales-y-resenas`.
  - Reporte `[REP-01]` PDF en `feature/14-reportes-pasaporte-y-rutas`.

### `feature/diego-06-realidad-aumentada` (Diego Mirabal)
- **Cubre** `REQ-05`, `REQ-06` y `REQ-07`.
- **Estado** Implementada en rama. Simulador en `/ra` y gestión administrativa en `/ra/puntos`. [Spec y pruebas de aceptación](specs/06-realidad-aumentada/spec.md).

### `feature/07-guias-y-comercios` (Freddy Fernández)
- **Cubre:** `[REQ-23]`, `[REQ-24]`, adscripción a rutas (`[REQ-09]` `sirve`), referencia sidebar `CUENTA → Datos del comercio` (`[M-11]`), `D-31`, tablas `guia`, `guia_especialidad`, `guia_idioma`, `trabaja`, `sirve`, `comercio`, `disponible`.
- **Estado:** Implementada en `feature/07-guias-y-comercios` (`docs/specs/07-guias-y-comercios.md`, `docs/design/pantallas/guias-y-comercios.md`, `GuiasModule`, `ComerciosModule`, `/guias`, `/comercios`, `/mi-guia`, `/mi-comercio`).
- **SQL y entrega:** Triggers de inmutabilidad (`guia`/`comercio`), coherencia `sirve ⊆ trabaja` y seguridad por columna aplicados y verificados en Supabase (`D-37`); documentado en `docs/segunda-entrega-freddy-fernandez.md`.

### `feature/08-rutas-turisticas` (Gabriel Bracho)
- **Cubre:** `[REQ-08]`, `[REQ-09]`, `[REQ-26]`, `[REQ-27]`, `[REQ-30]`, tablas `ruta_turistica`, `conforma`, `ruta_favorita`.
- **Estado:** Implementada en `feature/08-rutas-turisticas` (`docs/specs/08-rutas-turisticas.md`, `docs/design/pantallas/rutas-turisticas.md`, `RutasModule`, `/rutas`, `/rutas/:id`).
- **SQL:** Completo y activo en Supabase (`gabriel_bracho_triggers.sql` con secuencia unificada `conforma ∪ usa` `[RR-17]`/`[RR-19]` y `gabriel_bracho_seguridad.sql`).
- **Pendiente (en features posteriores):**
  - Reporte `[REP-02]` PDF en `feature/14-reportes-pasaporte-y-rutas`.
  - CRUD de `infraestructura_fisica` y `parada_transporte` en `feature/09-red-vial-y-transporte`.

### `feature/09-red-vial-y-transporte` (Diego Mirabal)
- **Cubre:** `[REQ-10]`, `[REQ-11]`, `[REQ-12]`, `[REQ-28]`, tablas `infraestructura_fisica`, `infraestructura_modo`, `se_despliega`, `parada_transporte`, `equipamiento_urbano`, `funciona`, `usa`, `cercana`.
- **Pendiente:**
  - **SQL (`diego_mirabal_triggers.sql` y `diego_mirabal_seguridad.sql`):** triggers para `[RR-21]` (vía con ≥ 1 modo permitido), `[RR-23]` (parada con ≥ 1 horario en `funciona`), `[RR-25]` (cierre total de vía inactiva sus paradas como transbordo), coordinación de `[RR-17]` en `usa`, y `GRANT`/`REVOKE` sobre las 8 tablas y secuencias.
  - Spec, diseño UI (`/vias`, `/paradas`), Backend (reutilizando `HorariosService` de `02` para `funciona`) y Frontend.

### `feature/10-experiencias-promocionales` (Freddy Fernández)
- **Cubre:** `[REQ-13]`, `[REQ-14]`, `[REQ-15]`, consulta en tiempo real de promociones vigentes (`[REQ-29]` parte promociones), `D-32`, tablas `experiencia_turistica`, `incluye` (consumiendo `ruta_turistica`, `conforma`, `sirve`, `guia`, `comercio`, `credencial_digital`).
- **Estado:** Implementada en `feature/10-experiencias-promocionales` (`docs/specs/10-experiencias-promocionales.md`, `docs/design/pantallas/experiencias-promocionales.md`, `ExperienciasModule`, `features/experiencias/`, `/promociones`, `/experiencias`, `ShellComponent` sección `EXPERIENCIAS`).
- **SQL y entrega:** Trigger diferido `[RR-28]`, validación `precio_total >= 0` y seguridad aplicados y verificados en Supabase (`D-37`); documentado en `docs/segunda-entrega-freddy-fernandez.md`.

### `feature/11-incidencias-en-ruta` (Freddy Fernández)
- **Cubre:** `[REQ-18]`, `[REQ-19]`, `[RR-38]`…`[RR-45]`, `D-33`, tabla `reporte_ruta` (consumiendo `hito`, `infraestructura_fisica`, `se_despliega`, `ruta_turistica`, `competencia` y `perfil`/`visitante`/`guia`/`ente_publico`).
- **Estado:** Implementada en `feature/11-incidencias-en-ruta` (`docs/specs/11-incidencias-en-ruta.md`, `docs/design/pantallas/incidencias-en-ruta.md`, `IncidenciasModule`, `features/incidencias/`, `/incidencias` en `app.routes.ts` y `ShellComponent`).
- **SQL y entrega:** Trigger endurecido `fn_reporte_validar()`, procedimientos `sp_verificar_incidencia`, `sp_prorrogar_incidencia`, `sp_cerrar_incidencia` y seguridad (`ON PROCEDURE`, `rv_app`, revocación Supabase) aplicados y verificados en Supabase (`D-37`); documentado en `docs/segunda-entrega-freddy-fernandez.md`.

### `feature/12-recorridos-credenciales-y-resenas` (Gabriel Bracho)
- **Cubre:** `[REQ-16]`, `[REQ-17]`, `[REQ-29]` (validación de pases y promociones vigentes), `[REQ-20]`, `[REQ-21]`, tablas `credencial_digital`, `recorrido`, `paso`, `evaluacion_experiencia`.
- **Estado:** Implementada en `feature/12-recorridos-credenciales-y-resenas` (`docs/specs/12-recorridos-credenciales-y-resenas.md`, `docs/design/pantallas/recorridos-credenciales-y-resenas.md`, `PasaporteModule` ampliado, `CredencialesModule`, `ResenasModule`, `/pasaporte`, `/rutas/:id`, `/credenciales`, `/validar-credencial`, `/resenas`).
- **SQL:** Completo y activo en Supabase (`gabriel_bracho_triggers.sql` y `gabriel_bracho_seguridad.sql`, `D-28`).
- **Pendientes por revisar (Gabriel Bracho — solo alcance de mis módulos, no tocar desde otras features):**
  - *(Resuelto en `feature/18-componentes-ui-y-pulido-ux`)* En el modal de emitir credencial (`/credenciales`), sugerir automáticamente el próximo día/horario abierto del hito según `cuenta_con` y mostrar aviso preventivo si la fecha elegida cae en un día cerrado (`[RR-36]`).
  - *(Resuelto en `feature/18-componentes-ui-y-pulido-ux`)* En `/validar-credencial` (`CredencialesModule`), permitir cancelar una credencial digital en estado `emitido` cuando la fecha u horario del hito impida validarla (`[RR-36]`).
  - *(Resuelto en `feature/18-componentes-ui-y-pulido-ux`)* Pulido general de filtros y selectores en mis tablas y formularios para acotar combinaciones y evitar selecciones o resultados imposibles.

### `feature/13-reportes-cobertura-e-historial` (Freddy Fernández)
- **Cubre:** `[REP-04]` Cobertura Territorial del Catálogo Patrimonial, `[REP-05]` Cobertura de Realidad Aumentada, `[REP-06]` Historial del Visitante (`D-23`, `D-30`, `D-35`).
- **Estado:** Implementada en `feature/13-reportes-cobertura-e-historial` (`docs/specs/13-reportes-cobertura-e-historial.md`, `docs/design/pantallas/reportes-cobertura-e-historial.md`, `ReportesCoberturaController` y `ReportesCoberturaService` en `ReportesModule`, `PdfExportService`, `/reportes/cobertura-territorial`, `/reportes/cobertura-ra`, `/reportes/historial-visitante` en `app.routes.ts` y `ShellComponent`).
- **SQL:** Consultas agregadas de solo lectura (`SELECT`) sin cambios en `sql/`.

### `feature/14-reportes-pasaporte-y-rutas` (Gabriel Bracho)
- **Cubre:** `[REP-01]` Expediente del Visitante, Accesibilidad y Pasaporte, `[REP-02]` Auditoría de Rutas, Cobertura y Progreso, `[REP-03]` Catálogo Geográfico 3D y Afluencia de Hitos.
- **Estado:** Implementada en `feature/14-reportes-pasaporte-y-rutas` (`docs/specs/14-reportes-pasaporte-y-rutas.md`, `docs/design/pantallas/reportes-pasaporte-y-rutas.md`, `ReportesModule`, `PdfExportService` con `jspdf` + `jspdf-autotable` [`D-30`], `/reportes/expediente`, `/reportes/cobertura-rutas`, `/reportes/afluencia`).

### `feature/15-reportes-infraestructura-y-liquidacion` (Diego Mirabal)
- **Cubre:** `[REP-07]` (`[M-09]`), `[REP-08]` (`[M-10]`), `[REP-09]` (`[M-11]`).
- **Implementado en la rama:** REP-07 con filtros, recurrencia y PDF; REP-08 con matriz de visitas por franja y PDF.
- **Pendiente:** REP-09, incluyendo sus pruebas de pantalla y exportación.

---

## 4. Pendientes Exclusivos de Gabriel Bracho (No tocar desde otras features)

> **Nota para agentes:** Esta sección agrupa únicamente tareas finales de **Gabriel Bracho** para cierre de la 2da Entrega. **No tocar módulos, specs ni scripts SQL de Diego Mirabal ni de Freddy Fernández** al ejecutarlas, salvo acuerdo previo explícito para el punto compartido de conexión runtime.

### 4.1 Completar Seguridad Lógica DCL (`Tarea 15` · Auditoría vs. `DCL Modelos.pdf` y criterio "50/50 App y BD")

- **Contexto:** Tras auditar la clase `DCL Modelos.pdf` (Prof. Marlene Goncalves) y el requisito del enunciado (`docs/Proyectosep26ene27.pdf`, pág. 9: *"roles, cuentas, privilegios de sistema y privilegios sobre objetos"* + criterio de que la seguridad opere ~50% en la aplicación y ~50% en la BD), la base actual ya cubre:
  - **En BD (`sql/gabriel_bracho_seguridad.sql`):** 6 roles organizacionales `NOLOGIN` (`rv_administrador`, `rv_ente_publico`, `rv_visitante`, `rv_guia`, `rv_comercio`, `rv_app`), `REVOKE ALL FROM PUBLIC`, privilegios por columna (`visitante` sin datos médicos para guías/comercios, `hito.estado_operativo`, `paso.validado`, `credencial_digital`, `evaluacion_experiencia`), bloqueo `DELETE` físico en `visitante`/`ruta_turistica`, funciones `SECURITY DEFINER` (`fn_recalcular_pasaporte_visitante`, `fn_gestionar_pasaporte_visitante`, `fn_actualizar_recorridos_realizados`, `fn_validar_credencial_digital`), revocación de `anon`/`authenticated` en Supabase y `sql/pruebas_gabriel_bracho_seguridad.sql` (**26/26 casos en verde**).
  - **En App (`rutas-venezuela-backend/` y `rutas-venezuela-frontend/`):** `authGuard`, `noAuthGuard`, `rolGuard`, menú por rol (`ShellComponent`), `AuthBasicaGuard`, `RolesGuard`, `@Roles(...)`, validación de propiedad (`req.usuario.id`) y competencia territorial (`D-20`).
- **Lo que falta por implementar (alcance de Gabriel sobre sus 16 tablas, en una rama propia `feature/gabriel-dcl-rls-vistas`):**
  1. **Cuentas reales (`CREATE USER` / `LOGIN`) y privilegios de cuenta/esquema (`DCL Modelos.pdf`, láminas 8, 12, 37):**
     - Agregar de forma idempotente en `sql/gabriel_bracho_seguridad.sql` (o coordinado en script común si el equipo lo aprueba en `docs/decisiones.md`) cuentas de demostración con `LOGIN` asociadas a cada rol (`u_rv_admin`, `u_rv_ente`, `u_rv_visitante`, `u_rv_guia`, `u_rv_comercio`, `u_rv_app` con `GRANT rv_* TO u_rv_*`), más privilegios de esquema/base de datos (`REVOKE CREATE ON SCHEMA public FROM PUBLIC`, `GRANT USAGE ON SCHEMA public TO rv_*`, `GRANT CONNECT ON DATABASE ...`), sin exponer contraseñas reales de producción/Supabase en el repo.
  2. **DAC reforzado con Vistas (`CREATE VIEW` — `DCL Modelos.pdf`, láminas 20 y 46):**
     - Crear al menos 2 vistas sobre tablas de Gabriel:
       - `vw_visitante_publico`: expone datos no médicos de `visitante` (ocultando `grupo_sanguineo` y `telefono_emergencia`), otorgando `GRANT SELECT` a `rv_guia` y `rv_comercio`.
       - `vw_resenas_visibles`: filtra `evaluacion_experiencia` con `WHERE estado_resenia = 'visible'`, otorgando `GRANT SELECT` a `rv_visitante`, `rv_guia` y `rv_comercio`.
  3. **Seguridad a Nivel de Fila en PostgreSQL (`ENABLE ROW LEVEL SECURITY` + `CREATE POLICY` — `DCL Modelos.pdf`, láminas 38–39):**
     - Activar `ROW LEVEL SECURITY` y definir políticas en tablas sensibles de Gabriel (`pasaporte_turistico`, `credencial_digital`, `evaluacion_experiencia`, `ruta_favorita`) usando `current_setting('app.usuario_id', true)` para aislar filas por visitante (permitiendo acceso total a `rv_administrador` y `rv_app`, lectura de reseñas `'visible'` o propias, y verificando compatibilidad tanto en PostgreSQL local/Docker como en Supabase y con las pruebas existentes).
  4. **Ampliar pruebas SQL y re-verificar:**
     - Añadir casos en `sql/pruebas_gabriel_bracho_seguridad.sql` probando inicio/uso de cuentas `LOGIN`, consulta de las vistas `vw_visitante_publico` / `vw_resenas_visibles`, y filtrado/bloqueo por fila con `SET LOCAL app.usuario_id` en políticas RLS.
- **Coordinación pendiente con Diego y Freddy ("50/50 real en runtime"):**
  - Hoy la API NestJS se conecta usando la cuenta del `.env` (`postgres` en Supabase) y no ejecuta `SET LOCAL ROLE rv_<rol>` ni `SET LOCAL app.usuario_id` por petición. **No modificar `typeorm.config.ts` ni código compartido sin consultarlo antes con Diego y Freddy** (y registrar la decisión en `docs/decisiones.md`), porque cambiar el rol de conexión afecta las tablas y triggers de los 3 integrantes.

### 4.2 Documento Completo de Contribución Individual (2da Entrega) y Cierre Formal de Gabriel

- **Objetivo:** Generar el documento formal de la 2da Entrega correspondiente a **Gabriel Bracho** (`docs/entrega2-gabriel-bracho.md` o sección lista para fusionar en el informe grupal final que exige `docs/Proyectosep26ene27.pdf`, págs. 8–9), **sin inventar datos** (verificar todo contra archivos reales del repo).
- **Contenido obligatorio que debe incluir el documento:**
  1. **Alcance y requisitos cubiertos por Gabriel:** `REQ-02`, `REQ-03`, `REQ-08`, `REQ-16`, `REQ-17`, `REQ-20`, `REQ-21`, `REQ-22`, `REQ-26`, `REQ-27`, `REQ-31`, funcionalidad de valor agregado `[VA-01]` Pasaporte Turístico Digital, mockups `[M-06]`/`[M-07]`/`[M-11]`, reportes `[REP-01]`–`[REP-03]` y detalle de sus features implementadas (`03-hitos-patrimoniales`, `05-visitantes-y-pasaporte`, `08-rutas-turisticas`, `12-recorridos-credenciales-y-resenas`, `14-reportes-pasaporte-y-rutas`, `gabriel-seguridad-pruebas`, `18-componentes-ui-y-pulido-ux`).
  2. **Ajustes aplicados sobre el Modelo E-R / Relacional:** incorporación de `paso.validado BOOLEAN NOT NULL DEFAULT TRUE` (`D-25`) y migración a `TIME(0)` en columnas de hora pura (`sql/create.sql`, `sql/gabriel_bracho.sql`).
  3. **Autoría DDL y Constraints (`sql/gabriel_bracho.sql`):** inventario de las 16 tablas, 16 secuencias, 14 claves foráneas y restricciones implícitas/CHECK/UNIQUE implementadas.
  4. **Autoría PL/pgSQL (`sql/gabriel_bracho_triggers.sql` y `sql/pruebas_gabriel_bracho_triggers.sql`):** detalle de las 33 reglas explícitas `RR-*` cubiertas (entre `CHECK`, 14 funciones PL/pgSQL, 13 triggers y 3 procedimientos almacenados: `sp_auditar_sello_paso`, `sp_canjear_credencial_digital` y `sp_cerrar_recorrido_ruta`, incluyendo secuencia unificada `conforma ∪ usa` `[RR-17]`/`[RR-19]`, canje `[RR-32]`/`[RR-35]`–`[RR-37]`, recálculo `fn_recalcular_pasaporte_visitante()` `[RR-64]`/`[RR-67]`) y batería de 44 casos de prueba con `ROLLBACK`.
  5. **Autoría de Seguridad Lógica (`sql/gabriel_bracho_seguridad.sql` y `sql/pruebas_gabriel_bracho_seguridad.sql`):** matriz RBAC por actor y privilegios por columna/rutina, defensa `SECURITY DEFINER`, revocación `anon`/`authenticated`, vistas/RLS/cuentas (una vez completado 4.1), enlace con la capa App ("50/50") y 32 casos de prueba con `ROLLBACK`.
  6. **Autoría de Reportes (`REP-01`, `REP-02`, `REP-03`) y UI Avanzada (`Spec 18`):** explicación del cambio de arquitectura (`D-10` → `D-23` → `D-30`), vistas nativas Angular + endpoints de solo lectura en `ReportesModule` + `PdfExportService` compartido (`jspdf` + `jspdf-autotable`), tablas TanStack con paginación/ordenamiento/filtros en servidor (`DataTableComponent`), `FilterBarComponent`, `ToastService`, paleta Ctrl+K y pulido UX de `Spec 18`.
  7. **Aclaratorias y Decisiones del Proyecto:** consolidado y explicación del reparto vertical final (`D-15`, ajustando la tabla horizontal previa de Fase 6 en `RutasVenezuela_Grupo6.pdf`) junto con las decisiones relevantes de `docs/decisiones.md`.
- **Recordatorio externo (sitio estático de planificación):** actualizar `https://gabrielbrachof.github.io/Planificacion-SBD-Grupo-6-Rutas-Venezuela/` (Tarea `01`) antes de la defensa para reflejar PostgreSQL/PL/pgSQL (no Oracle/PL/SQL), el rol `Ente Público` y `rv_app` en Tarea `15`, el reparto vertical por dominio en Fase 6 y el typo de fecha `2/11/26` → `02/12/26` en Tarea `16`.
