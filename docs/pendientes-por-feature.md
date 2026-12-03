# Pendientes y Deuda Técnica por Feature · RutasVenezuela

Documento vivo de seguimiento para registrar todo lo que queda pendiente, diferido o sujeto a ajuste posterior en cada feature del proyecto (Gitflow, SQL/BD, Backend, Frontend, Diseño UI/UX y Documentación).

---

## 1. Pendientes Transversales (Todo el Proyecto)

1. **Integración Gitflow (`feature/01-auth` → `develop`):**
   - *(Completado en `15b6bce`)* La rama `feature/01-auth` (`docs/specs/01-auth.md`, `D-22`, `D-23`, `docs/trazabilidad.md`, `AuthModule`, `/login`, guards y `ShellComponent` dinámico por rol) ya fue integrada en `develop`.
   - Revisar el cambio local sin commitear en `rutas-venezuela-frontend/angular.json` (clave `"analytics"` generada por Angular CLI: commitear o revertir).
2. **Registro de decisiones (`docs/decisiones.md`):**
   - *(Completado)* `D-24` (alcance aprobado de `02-territorio-y-entes` y separación de `01b-administradores`) ya quedó asentada en `docs/decisiones.md`.
   - Definir el mecanismo concreto de exportación a PDF en Angular para `D-23` (`@media print` / `window.print()` vs. librería cliente como `pdfmake` o `jsPDF`) antes de comenzar la Ola 3 de reportes (`13`–`15`).
3. **Sincronización de la migración a `TIME(0)` en Supabase:**
   - La migración de las 8 columnas de hora pura de `TIMESTAMP` a `TIME(0)` (`horario.hora_apertura`, `horario.hora_cierre`, `actividad.hora_inicio`, `actividad.hora_fin`, `ruta_turistica.hora_inicio`, `credencial_digital.hora_credencial`, `reporte_ruta.hora_deteccion`, `paso.hora_paso`) **ya se aplicó** en `sql/create.sql`, `sql/diego_mirabal.sql`, `sql/freddy_fernandez.sql`, `sql/gabriel_bracho.sql`, `sql/insert.sql` y `sql/freddy_fernandez_triggers.sql`.
   - **Pendiente operativo:** aplicar los `ALTER TABLE ... ALTER COLUMN ... TYPE TIME(0) USING col::time(0)` (o re-ejecutar los scripts desde cero) en la instancia viva de Supabase para mantener paridad con el repositorio.
4. **Orquestación local (`rutas-venezuela-backend/docker-compose.yml`):**
   - Actualmente solo monta los scripts de Freddy (`04_freddy_fernandez_triggers.sql` y `05_freddy_fernandez_seguridad.sql`). Falta montar en orden los de Gabriel (`gabriel_bracho_triggers.sql`, `gabriel_bracho_seguridad.sql`) y los futuros scripts de Diego (`diego_mirabal_triggers.sql`, `diego_mirabal_seguridad.sql`).
5. **Coherencia documental (`docs/trazabilidad.md`):**
   - Alinear el reparto vertical por dominio (`D-15`, secciones 2.4–2.6 de `docs/RutasVenezuela_Grupo6.pdf`) frente a la tabla visual de Fase 6 (pág. 38 del PDF, que mostraba reparto horizontal).

---

## 2. Resumen Ejecutivo por Feature

| Feature | Responsable | Estado | Spec | Diseño UI | Deuda SQL (Triggers / Seguridad) | Código (BE / FE) |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: |
| `00-arquitectura` | Equipo | Completada | Sí | `sistema-de-diseno.md` | Actualizar `docker-compose.yml` con scripts de Gabriel/Diego | Listo |
| `01-auth` | Diego / Equipo | Integrada en `develop` (`15b6bce`) | Sí | `login.md` | `GRANT SELECT` para `rv_app` sobre `perfil`, `ente_publico`, `administrador` (Diego) y `guia`, `comercio` (Freddy) | Listo |
| `01b-administradores` | Diego | Por iniciar | No | Pendiente (`M-01`…`M-04`) | `RR-52`, `RR-69` + `GRANT`/`REVOKE` en `diego_mirabal_*.sql` | No |
| `02-territorio-y-entes` | Diego | Implementada (`feature/02-territorio-y-entes`) | Sí (`Completada`) | Sí (`M-05-territorio-y-horarios.md`, `entes-publicos.md`) | `RR-01`, `RR-52` + `GRANT`/`REVOKE` en `diego_mirabal_*.sql` | No |
| `03-hitos-patrimoniales` | Gabriel | Por iniciar | No | Pendiente (`M-05` inf., `M-06`) | Completo en `gabriel_bracho_*.sql` | No |
| `04-cronogramas-culturales` | Freddy | Diseño listo | No | `M-08-cronogramas.md` | Completo en `freddy_fernandez_*.sql` | No |
| `05-visitantes-y-pasaporte` | Gabriel | Por iniciar | No | Pendiente (`M-07`, Perfil) | Completo en `gabriel_bracho_*.sql` | No |
| `06-realidad-aumentada` | Diego | Por iniciar | No | Pendiente | `GRANT`/`REVOKE` `punto_geoespacial` en `diego_mirabal_seguridad.sql` | No |
| `07-guias-y-comercios` | Freddy | Por iniciar | No | Pendiente | `RR-56`…`RR-59` + seguridad en `freddy_fernandez_*.sql` | No |
| `08-rutas-turisticas` | Gabriel | Por iniciar | No | Pendiente | Completo en `gabriel_bracho_*.sql` | No |
| `09-red-vial-y-transporte` | Diego | Por iniciar | No | Pendiente | `RR-21`, `RR-23`, `RR-25` (+ cruce `RR-17`) + seguridad | No |
| `10-experiencias-promocionales` | Freddy | Por iniciar | No | Pendiente | `RR-28` + seguridad en `freddy_fernandez_*.sql` | No |
| `11-incidencias-en-ruta` | Freddy | Por iniciar | No | Pendiente | `RR-42`…`RR-45` + seguridad en `freddy_fernandez_*.sql` | No |
| `12-recorridos-credenciales-y-resenas` | Gabriel | Por iniciar | No | Pendiente | Completo en `gabriel_bracho_*.sql` | No |
| `13-reportes-cobertura-e-historial` | Freddy | Por iniciar | No | Pendiente (`REP-04`…`06`) | Consultas sobre vistas/tablas + decisión PDF (`D-23`) | No |
| `14-reportes-pasaporte-y-rutas` | Gabriel | Por iniciar | No | Pendiente (`REP-01`…`03`) | Consultas sobre vistas/tablas + decisión PDF (`D-23`) | No |
| `15-reportes-infraestructura-y-liquidacion` | Diego | Por iniciar | No | Pendiente (`REP-07`…`09` sobre `M-09`…`M-11`) | Consultas sobre vistas/tablas + decisión PDF (`D-23`) | No |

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
  - **Seguridad SQL (`GRANT SELECT` para `rv_app`):** falta en `sql/diego_mirabal_seguridad.sql` sobre `perfil`, `ente_publico` y `administrador` (Diego), y falta ampliar `sql/freddy_fernandez_seguridad.sql` sobre `guia` y `comercio` (Freddy). *(Gabriel ya otorgó `SELECT` sobre `visitante`.)*
  - **Menú lateral (`ShellComponent`):** falta agregar la sección `INSTITUCIÓN → Datos del ente` (`/mi-ente`) para `ente_publico` (se incorpora en `feature/02-territorio-y-entes`).
  - **Alcance separado:** `[VA-03]` / `[REQ-33]` (CRUD de `administrador`, `[M-01]`…`[M-04]`) quedó fuera y pasa a `feature/01b-administradores`.

### `feature/01b-administradores` (Diego Mirabal)
- **Cubre:** `[VA-03]`, `[REQ-33]`, `[M-01]`…`[M-04]`, tablas `administrador` y `perfil`.
- **Pendiente:**
  - Redactar `docs/specs/01b-administradores.md`.
  - Redactar diseño en `docs/design/pantallas/M-01-04-administradores.md`.
  - **SQL (`diego_mirabal_triggers.sql` y `diego_mirabal_seguridad.sql`):** trigger `[RR-69]` (la cédula/pasaporte de un administrador no puede coincidir con la de un visitante), `[RR-52]` (exclusividad de `perfil`), y `GRANT`/`REVOKE` sobre `administrador` y `perfil` (`rv_administrador` y `rv_app` con DML completo; sin acceso para otros roles).
  - **Backend + Frontend:** módulo `AdministradoresModule` (incluyendo regla de `[M-04]` Caso B: un administrador no puede eliminar su propia cuenta), habilitar ruta `/administradores` en `ShellComponent` y `app.routes.ts`.

### `feature/02-territorio-y-entes` (Diego Mirabal)
- **Cubre:** `[REQ-01]`, `[REQ-25]`, catálogos de `D-18`, `D-20`, parte superior de `[M-05]`, `horario`, `ente_publico`, `competencia`, `perfil`.
- **Estado:** Implementada en `feature/02-territorio-y-entes` (`docs/specs/02-territorio-y-entes.md`, `D-24`).
- **Pendiente (fuera del alcance de esta feature / para fases siguientes):**
  - **Deuda SQL (en entrega SQL de Diego):** crear `sql/diego_mirabal_triggers.sql` (`[RR-01]` estado con ≥ 1 municipio, `[RR-52]` exclusividad de `perfil`) y `sql/diego_mirabal_seguridad.sql` (`GRANT`/`REVOKE` sobre `estado`, `municipio`, `parroquia`, `horario`, `perfil`, `ente_publico`, `competencia`).
  - **Integración con `03-hitos-patrimoniales`:** conectar el slot inferior de `/territorio` con el módulo de hitos patrimoniales y ejecutar pruebas E2E contra PostgreSQL real una vez aplicados los triggers de Diego.
  - **Integración posterior:** conectar la tabla de hitos en el slot inferior de `/territorio` cuando se implemente `feature/03-hitos-patrimoniales`.

### `feature/03-hitos-patrimoniales` (Gabriel Bracho)
- **Cubre:** `[REQ-02]`, `[REQ-03]`, mitad inferior de `[M-05]`, `[M-06]`, filtro `competencia=mia` (`D-18`, `D-20`), tablas `ubicacion_geografica`, `hito`, `hito_categoria`, `cuenta_con`.
- **SQL:** Completo (`gabriel_bracho_triggers.sql` con `RR-05`, `RR-06` y `gabriel_bracho_seguridad.sql`).
- **Pendiente:**
  - Spec `docs/specs/03-hitos-patrimoniales.md`.
  - Diseño UI de `[M-06]` e integración visual de la mitad inferior de `[M-05]`.
  - Backend `HitosModule` (consumiendo `TerritorioService` y `HorariosService` de `02`) y Frontend (`/hitos` + slot dentro de `/territorio` + `/hitos/nuevo` y edición).

### `feature/04-cronogramas-culturales` (Freddy Fernández)
- **Cubre:** `[VA-02]`, `[REQ-04]`, `[REQ-32]`, `[M-08]`, `D-05`, `D-17`, `D-18`, tablas `cronograma`, `actividad`.
- **SQL y Diseño:** SQL completo (`freddy_fernandez_triggers.sql`, `freddy_fernandez_seguridad.sql`) y diseño completo en `docs/design/pantallas/M-08-cronogramas.md`.
- **Pendiente:**
  - Spec `docs/specs/04-cronogramas.md` (cerrar la decisión pendiente del §12 de `M-08-cronogramas.md` en `docs/decisiones.md`, ya reflejada en `D-17`/`D-18`).
  - Backend `CronogramasModule` (incluyendo tarea programada o invocación periódica a `fn_finalizar_cronogramas_vencidos()`).
  - Frontend (`/hitos/:idHito/cronogramas`, calendario/lista, modales, vista de solo lectura `/agenda`), reutilizando `CatalogoTerritorialService` (`02`) y endpoints de `HitosModule` (`03`).

### `feature/05-visitantes-y-pasaporte` (Gabriel Bracho)
- **Cubre:** `[REQ-22]`, `[VA-01]`, `[REQ-31]`, `[M-07]`, tablas `visitante`, `rango_explorador`, `pasaporte_turistico`, `insignia_turistica`, `logro`.
- **SQL:** Completo en `gabriel_bracho_triggers.sql` y `gabriel_bracho_seguridad.sql`.
- **Pendiente:**
  - Spec, diseño UI (`[M-07]` Pasaporte, catálogo de rangos/insignias y pantalla `/perfil` de accesibilidad del visitante), backend y frontend.
  - Evaluar si se habilita pantalla pública de registro de visitante (`/registro`, que quedó fuera de `01-auth`).

### `feature/06-realidad-aumentada` (Diego Mirabal)
- **Cubre:** `[REQ-05]`, `[REQ-06]`, `[REQ-07]`, tabla `punto_geoespacial`.
- **Pendiente:**
  - Spec, diseño UI (`/ra`, formulario de puntos 3D y consulta espacial por proximidad con cálculo trigonométrico sobre decimales primitivos).
  - **SQL:** agregar `GRANT`/`REVOKE` de `punto_geoespacial` y `seq_punto_geoespacial` en `sql/diego_mirabal_seguridad.sql`.
  - Backend y Frontend. *(Depende de `03-hitos-patrimoniales`.)*

### `feature/07-guias-y-comercios` (Freddy Fernández)
- **Cubre:** `[REQ-23]`, `[REQ-24]`, adscripción a rutas (`[REQ-09]`), tablas `guia`, `guia_especialidad`, `guia_idioma`, `trabaja`, `comercio`, `disponible`.
- **Pendiente:**
  - **SQL:** ampliar `sql/freddy_fernandez_triggers.sql` (reglas `RR-55`..`RR-58` y validación de `perfil` exclusivo `[RR-52]`) y `sql/freddy_fernandez_seguridad.sql` (`GRANT`/`REVOKE` sobre las 6 tablas y secuencias, incluyendo `GRANT SELECT` para `rv_app` requerido por `01-auth`).
  - Spec, diseño UI, Backend (reutilizando `HorariosService.obtenerOCrear` de `02` para `disponible`) y Frontend.

### `feature/08-rutas-turisticas` (Gabriel Bracho)
- **Cubre:** `[REQ-08]`, `[REQ-09]`, `[REQ-26]`, `[REQ-27]`, `[REQ-30]`, tablas `ruta_turistica`, `conforma`, `ruta_favorita`.
- **SQL:** Completo en `gabriel_bracho_triggers.sql` (`RR-15`..`RR-19`) y `gabriel_bracho_seguridad.sql`.
- **Pendiente:**
  - Spec, diseño UI (rutas fijas para admin, rutas dinámicas para visitante, secuencia ordenada de hitos/paradas, favoritas y cálculo de ETA), Backend y Frontend.
  - Coordinar con `09-red-vial-y-transporte` la regla compartida `[RR-17]` (secuencia única entre `conforma` y `usa`).

### `feature/09-red-vial-y-transporte` (Diego Mirabal)
- **Cubre:** `[REQ-10]`, `[REQ-11]`, `[REQ-12]`, `[REQ-28]`, tablas `infraestructura_fisica`, `infraestructura_modo`, `se_despliega`, `parada_transporte`, `equipamiento_urbano`, `funciona`, `usa`, `cercana`.
- **Pendiente:**
  - **SQL (`diego_mirabal_triggers.sql` y `diego_mirabal_seguridad.sql`):** triggers para `[RR-21]` (vía con ≥ 1 modo permitido), `[RR-23]` (parada con ≥ 1 horario en `funciona`), `[RR-25]` (cierre total de vía inactiva sus paradas como transbordo), coordinación de `[RR-17]` en `usa`, y `GRANT`/`REVOKE` sobre las 8 tablas y secuencias.
  - Spec, diseño UI (`/vias`, `/paradas`), Backend (reutilizando `HorariosService` de `02` para `funciona`) y Frontend.

### `feature/10-experiencias-promocionales` (Freddy Fernández)
- **Cubre:** `[REQ-13]`, `[REQ-14]`, `[REQ-15]`, consulta de promociones vigentes (`[REQ-29]` parte promociones), tablas `experiencia_turistica`, `incluye`, `sirve`.
- **Pendiente:**
  - **SQL:** ampliar `sql/freddy_fernandez_triggers.sql` (`[RR-28]` toda experiencia incluye al menos un hito en `incluye`) y `sql/freddy_fernandez_seguridad.sql` (`GRANT`/`REVOKE` para comercios, guías, visitantes, admin y `rv_app`).
  - Spec, diseño UI, Backend y Frontend.

### `feature/11-incidencias-en-ruta` (Freddy Fernández)
- **Cubre:** `[REQ-18]`, `[REQ-19]`, tabla `reporte_ruta`.
- **Pendiente:**
  - **SQL:** ampliar `sql/freddy_fernandez_triggers.sql` con las reglas `[RR-42]` (reporte activo con fecha de resolución o prórroga no vencida), `[RR-43]` (solo visitante, guía o ente público genera reportes), `[RR-44]` (preliminar si lo genera visitante/guía sin `id_ente_verifica`) y `[RR-45]` (resuelto ↔ `id_ente_cierra`), más `GRANT`/`REVOKE` en `sql/freddy_fernandez_seguridad.sql`.
  - Spec, diseño UI (reporte ciudadano/guía y panel de verificación/prórroga/cierre para `ente_publico`), Backend y Frontend.

### `feature/12-recorridos-credenciales-y-resenas` (Gabriel Bracho)
- **Cubre:** `[REQ-16]`, `[REQ-17]`, `[REQ-29]` (validación de pases), `[REQ-20]`, `[REQ-21]`, tablas `credencial_digital`, `recorrido`, `paso`, `evaluacion_experiencia`.
- **SQL:** Completo en `gabriel_bracho_triggers.sql` y `gabriel_bracho_seguridad.sql`.
- **Pendiente:**
  - Spec (evaluar dividir en `12a-credenciales` y `12b-recorridos-y-resenas` si resulta muy grande), diseño UI, Backend y Frontend.

### `feature/13-reportes-cobertura-e-historial` (Freddy Fernández)
- **Cubre:** `[REP-04]` Cobertura Territorial del Catálogo Patrimonial, `[REP-05]` Cobertura de Realidad Aumentada, `[REP-06]` Historial del Visitante.
- **Pendiente:**
  - Cerrar detalle de exportación PDF (`D-23`) compartido para los 9 reportes.
  - Spec, diseño UI (no tienen mockups propios en `M-01`…`M-11`), endpoints agregados en Backend y vistas nativas en Angular con botón de exportación a PDF.

### `feature/14-reportes-pasaporte-y-rutas` (Gabriel Bracho)
- **Cubre:** `[REP-01]` Expediente del Visitante, Accesibilidad y Pasaporte, `[REP-02]` Auditoría de Rutas, Cobertura y Progreso, `[REP-03]` Catálogo Geográfico 3D y Afluencia de Hitos.
- **Pendiente:**
  - Spec, diseño UI (no tienen mockups propios en `M-01`…`M-11`), endpoints agregados en Backend y vistas nativas en Angular con exportación a PDF (`D-23`).

### `feature/15-reportes-infraestructura-y-liquidacion` (Diego Mirabal)
- **Cubre:** `[REP-07]` (`[M-09]`), `[REP-08]` (`[M-10]`), `[REP-09]` (`[M-11]`).
- **Pendiente:**
  - Spec, adaptación de diseño UI sobre `[M-09]`…`[M-11]` (ajustando botones de exportación conforme a `D-23`: PDF nativo desde la UI; confirmar si se conserva o descarta el botón `XLSX` del mockup), endpoints agregados en Backend y vistas Angular.
