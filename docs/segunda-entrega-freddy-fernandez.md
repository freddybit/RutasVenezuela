# RutasVenezuela — Contribución Individual para la Segunda Entrega

- **Proyecto:** *Plataforma de Rutas Turísticas y Culturales de Venezuela (RutasVenezuela)*
- **Universidad:** Universidad Católica Andrés Bello (UCAB) · Sistemas de Bases de Datos · Grupo 6
- **Entrega:** Segunda Entrega — Sistema de Base de Datos Transaccional (OLTP) y Aplicación Web
- **Integrante:** **Freddy Fernández**
- **Rama de trabajo:** `feature/freddy-procedimientos-y-pruebas-sql` (sobre `develop`, con 6 ramas `feature/*` trazables conservadas)

---

## Resumen Ejecutivo de Aportes

Este documento consolida la contribución técnica individual de **Freddy Fernández** para la Segunda Entrega, cubriendo de punta a punta las cuatro capas exigidas en la Sección 2.2 del enunciado (*Base de Datos OLTP*, *Integridad y PL/pgSQL*, *Seguridad Lógica* y *Aplicación Web + Reportes*):

| Dimensión | Contribución individual (Freddy Fernández) | Alcance total del proyecto |
| --- | --- | --- |
| **Modelo relacional y DDL** | **12 tablas** y **13 secuencias** en `sql/freddy_fernandez.sql` (sincronizadas en `create.sql`, `alter.sql`, `drop.sql`) | 45 tablas en PostgreSQL |
| **Carga de datos de prueba** | **369 registros** semilla venezolanos distribuidos en las 12 tablas propias (`sql/insert.sql`) | ~1,415 registros totales |
| **Automatización PL/pgSQL** | **13 funciones**, **14 triggers** (`CONSTRAINT DEFERRABLE` y `BEFORE/AFTER`) y **5 procedimientos almacenados** (`CREATE PROCEDURE`) + **20 reglas `CHECK`** y **15 claves `UNIQUE`** | Reglas `[RR-08]`…`[RR-13]`, `[RR-28]`…`[RR-29]`, `[RR-38]`…`[RR-45]`, `[RR-55]`…`[RR-58]`, `D-31`, `D-33` |
| **Seguridad lógica en BD** | **6 roles de grupo** (`rv_*`) con revocación previa a `PUBLIC`/`anon`/`authenticated`, privilegios por columna (`comercio.cuenta_bancaria`, `guia`, `comercio`, `reporte_ruta`) y control `EXECUTE` sobre secuencias, funciones y procedimientos almacenados | Mínimo privilegio por actor |
| **API Backend (NestJS)** | **57 endpoints REST** en 8 controladores (`hito-cronogramas`, `cronogramas`, `actividades`, `guias`, `comercios`, `experiencias`, `incidencias`, `reportes-cobertura`) | API modular NestJS 12 |
| **Aplicación Web (Angular)** | **13 rutas / flujos funcionales** (`[M-08]`, `/agenda`, `/guias`, `/mi-guia`, `/comercios`, `/mi-comercio`, `/promociones`, `/experiencias`, `/incidencias`, `/reportes/*`) con tablas TanStack paginadas/ordenables/filtrables en servidor | SPA Angular 22 unificada |
| **Reportes integrados** | **3 reportes web + PDF** (`REP-04` Cobertura Territorial, `REP-05` Cobertura de RA, `REP-06` Historial del Visitante) sobre `PdfExportService` | 8 de 9 reportes implementados |
| **Pruebas automatizadas** | **47 pruebas SQL de triggers y procedimientos** (`47/47` verificadas en Supabase) + **35 casos SQL de seguridad** (privilegios verificados en Supabase) + **14 archivos spec BE** y **13 archivos spec FE** en la suite unificada (`50 archivos / 119 tests FE` en verde; `oxlint`/`ng lint`/`tsc` en verde) | Suite unificada en verde |

---

## 1. Ambiente de Desarrollo Unificado y Arquitectura Técnica

Todo el equipo opera sobre el mismo ambiente técnico definido en `docs/decisiones.md` (`D-01`…`D-37`) para garantizar interoperabilidad entre módulos de los tres integrantes:

| Capa | Tecnología y versión | Rol en la arquitectura |
| --- | --- | --- |
| **SGBD Relacional (OLTP)** | **PostgreSQL 17 / Supabase** (con soporte Docker local vía `rutas-venezuela-backend/docker-compose.yml`) | Núcleo transaccional OLTP: esquema relacional, restricciones declarativas, triggers PL/pgSQL, procedimientos almacenados y seguridad lógica por roles. |
| **Backend API** | **NestJS `12.6.3`**, **TypeORM `1.1.3`**, driver **`pg 8.23.1`**, ESM, `class-validator 0.15.1` | Capa de servicios REST, validación DTO, guards por rol (`AuthBasicaGuard`, `RolesGuard`), manejo uniforme de errores PostgreSQL (`DatabaseExceptionFilter` para `ERRCODE 'P0001'`, `23505`, `23503`, `23514`, `23502`) y consultas SQL parametrizadas. |
| **Frontend Web** | **Angular `22.3.0`** (standalone, signals), **TanStack Table `@tanstack/angular-table 9.3.2`**, **Tailwind CSS 4** | Interfaz web responsiva bajo Paleta A (*Azul Orinoco `#14365D` + Oro `#F2B705`*, `D-16`), con tablas paginadas, ordenadas y filtradas del lado del servidor (`D-03`). |
| **Reportes y PDF** | **Reportes web nativos + `jspdf 4.2.1` + `jspdf-autotable 5.0.9`** (`D-23`, `D-30`) | Vistas de consulta territorial, cobertura RA e historial en Angular con exportación directa a PDF mediante importación dinámica (`PdfExportService`). |
| **Calidad y Pruebas** | **Vitest**, **`oxlint`** (BE), **`angular-eslint`** (FE), y baterías transaccionales `psql` / Supabase (`ROLLBACK`) | Validación continua de reglas de negocio, seguridad, accesibilidad de plantillas y compilación sin errores. |

### Flujo transaccional y de seguridad en tiempo real

1. El usuario inicia sesión en `/login` usando su identificador natural de actor (`D-22`: RTN + licencia para guía, RIF para comercio/ente público, cédula/pasaporte para visitante/administrador) y la SPA adjunta `X-Usuario-Id` y `X-Rol` en cada petición.
2. En el backend, `AuthBasicaGuard` y `RolesGuard` validan la sesión contra PostgreSQL, aplican `@Roles(...)`, verifican titularidad (`id_guia`, `id_comercio`, `id_perfil_genera`) y validan competencia territorial del `ente_publico` (`D-20`) tanto en hitos como en vías (`se_despliega`).
3. PostgreSQL aplica de forma autónoma las restricciones `CHECK`, `UNIQUE`, claves foráneas, triggers PL/pgSQL (`BEFORE`, `AFTER` y `CONSTRAINT DEFERRABLE INITIALLY DEFERRED`), procedimientos almacenados (`sp_*`) y privilegios por rol/columna de `sql/freddy_fernandez_seguridad.sql`. Si una regla se incumple, `DatabaseExceptionFilter` traduce el error `P0001` (`RR-*`, `D-*`) a una respuesta HTTP legible.

---

## 2. Ajustes al Modelo Entidad–Relación (Primera → Segunda Entrega)

Durante el despliegue OLTP se respetó íntegramente el modelo relacional acordado, incorporando los ajustes documentados en `docs/decisiones.md`:

1. **Migración a `TIME(0)` en atributos de hora pura (`D-25`):** Las columnas `actividad.hora_inicio`, `actividad.hora_fin` y `reporte_ruta.hora_deteccion` utilizan `TIME(0)` en lugar de `TIMESTAMP`, facilitando validaciones horarias y renderizado limpio `"HH:mm"` en la agenda cultural (`[M-08]`) e incidencias.
2. **Separación de clave de negocio `numero_reporte` con secuencia dedicada:** `reporte_ruta` conserva `id_reporte_ruta` (`seq_reporte_ruta`) como PK subrogada y `numero_reporte` (`seq_numero_reporte`) como correlativo único visible (`uq_reporte_ruta_clave`), asegurando trazabilidad e inmutabilidad (`trg_reporte_validar`).
3. **Políticas formales de borrado físico vs. borrado lógico:**
   - **Borrado físico controlado:** `cronograma` (en cascada sobre `actividad` vía `ON DELETE CASCADE`), `actividad` (siempre conservando al menos una por cronograma, `[RR-08]`), `experiencia_turistica` (limpiando primero `incluye` si no posee `credencial_digital`), y `guia`/`comercio` (limpiando `trabaja`/`sirve` o `disponible` + `perfil` únicamente si no tienen historial en `experiencia_turistica`, `credencial_digital` ni `reporte_ruta`).
   - **Borrado lógico / transición de estado:** cancelación de actividades (`'Activa' → 'Cancelada'`), finalización de cronogramas (`'Activo' → 'Finalizado'`), cierre definitivo de incidencias (`'resuelto'` con `id_ente_cierra`, irreversible en `reporte_ruta` sin `DELETE` físico) y finalización anticipada de experiencias promocionales.

---

## 3. Autoría de Scripts DDL y Tablas de Base de Datos (`DROP`, `CREATE`, `ALTER`, `INSERT`)

### 3.1 Scripts SQL bajo autoría de Freddy Fernández

| Archivo SQL | Propósito y autoría |
| --- | --- |
| `sql/freddy_fernandez.sql` | Script modular autocontenido con las **12 tablas**, **13 secuencias** (`seq_*` + `seq_numero_reporte`), **20 restricciones `CHECK`**, **15 claves `UNIQUE`**, `ALTER SEQUENCE ... OWNED BY` y **23 claves foráneas** correspondientes a VA-02 y los Módulos 3 (`sirve`), 5, 7 y 9 (`guia`, `comercio`). |
| `sql/create.sql`, `sql/alter.sql`, `sql/drop.sql` | Scripts unificados del equipo donde se encuentran integradas con comentarios `-- Autor: Freddy Fernandez` las 12 tablas, 13 secuencias, claves foráneas y sentencias `DROP` ordenadas. |
| `sql/insert.sql` | Carga inicial de datos de prueba; **369 filas** corresponden a las 12 tablas bajo responsabilidad de Freddy Fernández. |
| `sql/freddy_fernandez_triggers.sql` | Automatización PL/pgSQL (**13 funciones, 14 triggers y 5 procedimientos almacenados**). |
| `sql/freddy_fernandez_seguridad.sql` | Seguridad lógica basada en roles (`NOLOGIN`), privilegios mínimos por tabla/columna, secuencias, funciones, procedimientos almacenados y revocación Supabase (`anon`/`authenticated`). |
| `sql/pruebas_freddy_fernandez_triggers.sql` | Batería reproducible de **47 casos de prueba** transaccionales (`ROLLBACK`) para validar todos los triggers, funciones y procedimientos almacenados. |
| `sql/pruebas_freddy_fernandez_seguridad.sql` | Batería reproducible de **35 casos de prueba** (`SET ROLE` y matriz de privilegios) para validar permisos positivos y denegaciones por rol, columna y rutina. |

### 3.2 Detalle de las 12 tablas, claves, restricciones declarativas y carga inicial (`insert.sql`)

| Módulo | Tabla (`secuencia`) | Clave primaria / alternas (`UNIQUE`) | Reglas declarativas (`CHECK`) y FKs | Filas en `insert.sql` |
| --- | --- | --- | --- | ---: |
| **VA-02** | `cronograma` (`seq_cronograma`) | PK `id_cronograma`; UQ `(id_hito, nombre_cronograma, fecha_inicio)` | `[RR-09]` `fecha_inicio <= fecha_fin`, `estado_cronograma IN ('Activo', 'Finalizado')`; FK `hito` | **20** |
| **VA-02** | `actividad` (`seq_actividad`) | PK `id_actividad`; UQ `(id_cronograma, nombre_actividad, fecha_act)` | `[RR-10]` `hora_inicio < hora_fin`, `cupo_maximo >= 1`, `costo_entrada >= 0`, `estado_actividad IN ('Activa', 'Cancelada', 'Finalizada')`; FK `cronograma` (`ON DELETE CASCADE`) | **40** |
| **Mód. 9** | `guia` (`seq_guia`) | PK `id_guia`; UQ `(rtn, codigo_licencia)`; UQ `id_perfil` (`[RR-55]`) | `[RR-56]` `anios_trayectoria >= 0`, `tarifa_horaria >= 0`; FK `perfil` | **20** |
| **Mód. 9** | `guia_especialidad` (`seq_guia_especialidad`) | PK `id_guia_especialidad`; UQ `(id_guia, especialidad)` | FK `guia` (`ON DELETE CASCADE`) | **40** |
| **Mód. 9** | `guia_idioma` (`seq_guia_idioma`) | PK `id_guia_idioma`; UQ `(id_guia, idioma)` | FK `guia` (`ON DELETE CASCADE`) | **37** |
| **Mód. 9** | `trabaja` (`seq_trabaja`) | PK `id_trabaja`; UQ `(id_guia, id_municipio)` | FKs `guia` y `municipio` | **30** |
| **Mód. 9** | `comercio` (`seq_comercio`) | PK `id_comercio`; UQ `rif`; UQ `id_perfil` y UQ `razon_social` (`[RR-57]`) | `[RR-58]` `aforo >= 1`; FKs `ubicacion_geografica` y `perfil` | **20** |
| **Mód. 9** | `disponible` (`seq_disponible`) | PK `id_disponible`; UQ `(id_comercio, id_horario)` | FKs `comercio` (`ON DELETE CASCADE`) y `horario` | **60** |
| **Mód. 3** | `sirve` (`seq_sirve`) | PK `id_sirve`; UQ `(id_guia, id_ruta_turistica)` | FKs `guia` y `ruta_turistica` | **28** |
| **Mód. 5** | `experiencia_turistica` (`seq_experiencia_turistica`) | PK `id_experiencia_turistica`; UQ `(titulo, fecha_activacion)` | `[RR-29]` `fecha_vencimiento > fecha_activacion`, `cupo_maximo_por_grupo >= 1`, `porcentaje_descuento BETWEEN 0 AND 100`; FKs `ruta_turistica`, `guia`, `comercio` | **20** |
| **Mód. 5** | `incluye` (`seq_incluye`) | PK `id_incluye`; UQ `(id_experiencia_turistica, id_hito)` | FKs `experiencia_turistica` y `hito` | **34** |
| **Mód. 7** | `reporte_ruta` (`seq_reporte_ruta`, `seq_numero_reporte`) | PK `id_reporte_ruta`; UQ `numero_reporte` | `[RR-38]`/`[RR-39]` XOR hito/vía (`num_nonnulls = 1`); `[RR-40]` severidad/estado/resolución; `[RR-41]` prórroga justificada y posterior; `[RR-42]` activo con resolución; `[RR-45]` resuelto ↔ `id_ente_cierra`; 5 FKs (`perfil`, `hito`, `infraestructura_fisica`, `ente_publico` ×2) | **20** |
| **Total** | **12 tablas · 13 secuencias** | **15 claves `UNIQUE`** | **20 restricciones `CHECK` · 23 claves foráneas** | **369** |

### 3.3 Coherencia y realismo de los datos de prueba venezolanos

Los **369 registros** semilla cubren escenarios turísticos reales distribuidos en Distrito Capital, Miranda, Mérida, Falcón, Zulia, Bolívar, Lara, Nueva Esparta y Sucre:
- **Cronogramas y Actividades (`VA-02`):** 20 cronogramas (activos y finalizados) y 40 actividades culturales (visitas guiadas, talleres artesanales, recitales, exposiciones, ferias gastronómicas, teatro y conciertos) en los hitos del país.
- **Guías y Comercios (`Mód. 9` y `sirve`):** 20 guías acreditados por INATUR / IPC / INPARQUES con especialidades, idiomas, zonas `trabaja` y adscripciones `sirve`; 20 comercios aliados con ubicación 3D, RIF, permiso sanitario, aforo, cuenta bancaria institucional y 60 franjas de horario `disponible`.
- **Experiencias y Reportes de Ruta (`Mód. 5` y `Mód. 7`):** 20 combos promocionales con hitos incluidos en `incluye`, descuentos y códigos promocionales; y 20 reportes de incidencias sobre hitos y tramos viales abarcando todo el ciclo de vida (`preliminar`, `activo`, prórroga justificada y `resuelto`).

---

## 4. Automatización de Reglas de Integridad en PostgreSQL (PL/pgSQL)

Toda regla de negocio e integridad explícita que involucra múltiples filas, tablas cruzadas, transiciones automáticas o inmutabilidad fue automatizada directamente en PostgreSQL en `sql/freddy_fernandez_triggers.sql`.

### 4.1 Inventario de Funciones, Triggers y Procedimientos Almacenados (`sql/freddy_fernandez_triggers.sql`)

| # | Función PL/pgSQL | Trigger(s) y tabla(s) | Tipo / Modo | Regla automatizada |
| --- | --- | --- | --- | --- |
| 1 | `fn_actividad_validar()` | `trg_actividad_validar` (`actividad`) | `BEFORE INSERT OR UPDATE` | **`[RR-11]`** (fecha de actividad dentro del periodo del cronograma), **`[RR-12]`** (sin actividades `Activa` en hito clausurado/cerrado) y **`[RR-13]`** (sin actividades `Activa` en cronograma `Finalizado`). |
| 2 | `fn_cronograma_validar_periodo()` | `trg_cronograma_validar_periodo` (`cronograma`) | `BEFORE UPDATE OF fecha_inicio, fecha_fin` | **`[RR-11]`**: impide acortar el rango de fechas de un cronograma si alguna actividad existente quedaría fuera del nuevo periodo. |
| 3 | `fn_cronograma_finalizar_actividades()` | `trg_cronograma_finalizar_actividades` (`cronograma`) | `AFTER UPDATE OF estado_cronograma` | **`[RR-13]` (transición automática):** al pasar un cronograma a `'Finalizado'`, todas sus actividades en estado `'Activa'` pasan automáticamente a `'Finalizada'`. |
| 4 | `fn_hito_cancelar_actividades()` | `trg_hito_cancelar_actividades` (`hito`) | `AFTER UPDATE OF estado_operativo` | **`[RR-12]` (transición automática):** si un hito pasa a `'clausurado temporalmente'` o `'cerrado permanentemente'`, sus actividades `'Activa'` pasan automáticamente a `'Cancelada'`. |
| 5 | `fn_cronograma_tiene_actividades()` | `trg_cronograma_tiene_actividades` (`cronograma`), `trg_actividad_cronograma_no_vacio` (`actividad`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-08]`**: todo cronograma debe poseer `>= 1` actividad al cierre de la transacción (permite alta transaccional y borrado `ON DELETE CASCADE`). |
| 6 | `fn_finalizar_cronogramas_vencidos()` | *(Invocada por backend `VigenciaCronogramasService` y administración)* | `FUNCTION () RETURNS INTEGER` | **Vigencia `VA-02`:** finaliza los cronogramas `'Activo'` con `fecha_fin < LOCALTIMESTAMP`, disparando `[RR-13]` sobre sus actividades. |
| 7 | `fn_guia_claves_inmutables()` | `trg_guia_claves_inmutables` (`guia`) | `BEFORE UPDATE OF rtn, codigo_licencia` (`WHEN`) | **`[D-31]`**: protege la inmutabilidad del `rtn` y `codigo_licencia` de un guía tras su registro. |
| 8 | `fn_comercio_rif_inmutable()` | `trg_comercio_rif_inmutable` (`comercio`) | `BEFORE UPDATE OF rif` (`WHEN`) | **`[D-31]`**: protege la inmutabilidad del `rif` de un comercio aliado tras su registro. |
| 9 | `fn_sirve_validar_coherencia()` | `trg_sirve_validar_coherencia` (`sirve`) | `BEFORE INSERT OR UPDATE OF id_guia, id_ruta_turistica` | **`[D-31]`**: exige que `sirve` apunte únicamente a rutas fijas (`id_visitante_creador IS NULL`) cuyo `id_municipio` pertenezca a las zonas `trabaja` del guía (`sirve ⊆ trabaja`). |
| 10 | `fn_trabaja_validar_sirve()` | `trg_trabaja_validar_sirve` (`trabaja`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[D-31]`**: impide retirar un municipio de `trabaja` mientras el guía conserve rutas en `sirve` en ese municipio (permitiendo reemplazo `DELETE` + `INSERT` y baja completa del guía). |
| 11 | `fn_experiencia_validar_precio()` | `trg_experiencia_validar_precio` (`experiencia_turistica`) | `BEFORE INSERT OR UPDATE OF precio_total` | **`[RR-29]` (complemento):** valida `precio_total >= 0`. |
| 12 | `fn_experiencia_tiene_hitos()` | `trg_experiencia_tiene_hitos` (`experiencia_turistica`), `trg_incluye_experiencia_no_vacia` (`incluye`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-28]`**: toda `experiencia_turistica` debe incluir `>= 1` hito en `incluye` al hacer `COMMIT`. |
| 13 | `fn_reporte_validar()` | `trg_reporte_validar` (`reporte_ruta`) | `BEFORE INSERT OR UPDATE` | **`[RR-42]`, `[RR-43]`, `[RR-44]`, `[RR-45]`, `[D-33]`:** autor válido (`visitante`/`guia`/`ente_publico`), inmutabilidad de `id_perfil_genera` y `numero_reporte`, bloqueo de modificación desde `'resuelto'` o retroceso `'activo' → 'preliminar'`, coherencia de `id_ente_verifica`, vigencia `>= CURRENT_DATE` y bloqueo BD de edición de `visitante`/`guia` fuera de `'preliminar'`. |

#### Procedimientos almacenados de negocio (`CREATE PROCEDURE` — 5 procedimientos)

| # | Procedimiento (`CALL sp_*`) | Parámetros | Roles autorizados | Regla / Comportamiento automatizado |
| --- | --- | --- | --- | --- |
| 1 | `sp_finalizar_cronograma` | `p_id_cronograma NUMERIC(10,0)` | `rv_administrador`, `rv_ente_publico`, `rv_app` | **`[VA-02]` / `[REQ-04]` / `[RR-13]`:** Bloquea la fila con `FOR UPDATE`, verifica que exista y no esté `'Finalizado'`, y actualiza `estado_cronograma = 'Finalizado'` disparando `trg_cronograma_finalizar_actividades`. |
| 2 | `sp_cancelar_actividad` | `p_id_actividad NUMERIC(10,0)` | `rv_administrador`, `rv_ente_publico`, `rv_app` | **`[VA-02]` / `[REQ-04]`:** Bloquea la fila con `FOR UPDATE`, exige `estado_actividad = 'Activa'` y la pasa a `'Cancelada'`. |
| 3 | `sp_verificar_incidencia` | `p_id_reporte_ruta NUMERIC(10,0)`, `p_id_ente_verifica NUMERIC(10,0)`, `p_fecha_resolucion TIMESTAMP`, `p_nivel_severidad VARCHAR(7) DEFAULT NULL` | `rv_ente_publico`, `rv_app` | **`[REQ-19]` / `[RR-42]` / `[RR-44]`:** Bloquea el reporte con `FOR UPDATE`, valida estado `'preliminar'` y existencia del ente verificador, activando el reporte con fecha y severidad ratificada. |
| 4 | `sp_prorrogar_incidencia` | `p_id_reporte_ruta NUMERIC(10,0)`, `p_fecha_prorroga TIMESTAMP`, `p_justificacion_prorroga TEXT` | `rv_ente_publico`, `rv_app` | **`[REQ-19]` / `[RR-41]` / `[RR-42]`:** Bloquea el reporte con `FOR UPDATE`, exige estado `'activo'`, justificación no vacía y fecha estrictamente posterior a la prórroga previa, disparando `CHECK` y `trg_reporte_validar`. |
| 5 | `sp_cerrar_incidencia` | `p_id_reporte_ruta NUMERIC(10,0)`, `p_id_ente_cierra NUMERIC(10,0)` | `rv_ente_publico`, `rv_app` | **`[REQ-19]` / `[RR-44]` / `[RR-45]`:** Bloquea con `FOR UPDATE`, valida estado distinto de `'resuelto'` y ente existente, ejecutando el cierre formal irreversible y completando `id_ente_verifica`/`fecha_resolucion` si provenía de `'preliminar'`. |

---

## 5. Diseño e Implementación de Seguridad Lógica en Base de Datos

La seguridad lógica está implementada íntegramente en PostgreSQL mediante `sql/freddy_fernandez_seguridad.sql` bajo el **principio de mínimo privilegio**, sin conceder `TRUNCATE`, `REFERENCES` ni `TRIGGER`, y revocando previamente todo acceso a `PUBLIC` y a los roles de Supabase (`anon` y `authenticated`).

### 5.1 Matriz de roles y privilegios (`rv_*`)

| Rol de grupo (`NOLOGIN`) | `VA-02` (`cronograma`, `actividad`) | Feature 07 (`guia`, `comercio`, `trabaja`, `sirve`, `disponible`) | Feature 10 (`experiencia_turistica`, `incluye`) | Feature 11 (`reporte_ruta`) y `sp_*` |
| --- | --- | --- | --- | --- |
| **`rv_administrador`** | `SELECT, INSERT, UPDATE, DELETE` + secuencias | `SELECT, INSERT, UPDATE, DELETE` + las 7 secuencias | `SELECT, INSERT, UPDATE, DELETE` + secuencias | `SELECT` en `reporte_ruta` *(supervisión)*; `EXECUTE` en `fn_finalizar_cronogramas_vencidos`, `sp_finalizar_cronograma`, `sp_cancelar_actividad` |
| **`rv_app`** | `SELECT, INSERT, UPDATE, DELETE` + secuencias | `SELECT, INSERT, UPDATE, DELETE` + las 7 secuencias *(desbloquea login `01-auth`)* | `SELECT, INSERT, UPDATE, DELETE` + secuencias | `SELECT, INSERT, UPDATE, DELETE` + secuencias; `EXECUTE` en las 6 rutinas públicas/`sp_*` |
| **`rv_ente_publico`** | `SELECT, INSERT, UPDATE, DELETE` + secuencias | `SELECT` en guías/zonas/rutas y **`SELECT` por columna en `comercio` (oculta `cuenta_bancaria`)** | `SELECT` | `SELECT, INSERT, UPDATE` en `reporte_ruta` *(sin `DELETE`)*; `EXECUTE` en los **5 `sp_*`** |
| **`rv_visitante`** | `SELECT` | `SELECT` en guías/zonas/rutas y **`SELECT` por columna en `comercio` (oculta `cuenta_bancaria`)** | `SELECT` | `SELECT, INSERT` + **`UPDATE (narrativa_evento, nivel_severidad)`** *(solo en `'preliminar'` vía trigger `D-33`)* + `USAGE, SELECT` en secuencias |
| **`rv_guia`** | `SELECT` | **`UPDATE (acreditacion, anios_trayectoria, tarifa_horaria)`** en `guia`; `INSERT, DELETE` en `guia_especialidad`, `guia_idioma`, `trabaja`, `sirve` + secuencias; `comercio` sin `cuenta_bancaria` | `SELECT, INSERT, UPDATE, DELETE` + secuencias | `SELECT, INSERT` + **`UPDATE (narrativa_evento, nivel_severidad)`** *(solo en `'preliminar'` vía `D-33`)* + secuencias |
| **`rv_comercio`** | `SELECT` | `SELECT` completo en `comercio` + **`UPDATE` sin `rif`**; `INSERT, DELETE` en `disponible` + `seq_disponible` | `SELECT, INSERT, UPDATE, DELETE` + secuencias | `SELECT` en `reporte_ruta` |

- **Protección de funciones de trigger:** las 12 funciones de trigger tienen `REVOKE ALL FROM PUBLIC`, `anon` y `authenticated`.
- **Respaldo en API ("50/50"):** además del blindaje en PostgreSQL, los controladores NestJS validan `@Roles(...)`, titularidad (`id_guia`, `id_comercio`, autor `id_perfil_genera`) y competencia territorial (`D-20`) en `cronogramas`, `experiencias` e `incidencias`.

---

## 6. Implementación de Módulos de Aplicación (CRUD, Interfaces y Flujos)

Cada feature fue especificada previamente en `docs/specs/` bajo *Spec-Driven Development* e implementada con tablas TanStack paginadas, ordenables y filtrables del lado del servidor (`D-03`).

### 6.1 Cronogramas y Actividades Culturales (`feature/04-cronogramas-culturales`)
- **Requisitos y diseño:** `[VA-02]`, `[REQ-04]`, `[REQ-32]`, `[M-08]`, `D-05`, `D-17`, `D-18`, `D-29`.
- **Backend (`src/modules/cronogramas/` — 13 endpoints en `HitoCronogramasController`, `CronogramasController` y `ActividadesController`):**
  - `GET/POST /api/hitos/:idHito/cronogramas`, `GET /api/hitos/:idHito/actividades`, `GET/PATCH/DELETE /api/cronogramas/:id`, `POST /api/cronogramas/:id/actividades`, `POST /api/cronogramas/finalizar-vencidos`, `GET /api/actividades/tipos`, `GET/PATCH/DELETE /api/actividades/:id`, `PATCH /api/actividades/:id/cancelar`.
  - `VigenciaCronogramasService` ejecuta `fn_finalizar_cronogramas_vencidos()` al arrancar el módulo, por intervalo configurable y bajo demanda administrativa.
  - Restricción territorial `D-20` para `ente_publico` al escribir, con lectura libre para todos los roles autenticados.
- **Frontend (`features/cronogramas/` — `/hitos/cronogramas`, `/agenda`, `/hitos/:idHito/cronogramas`):**
  - Localizador de hitos previo (`CronogramasLocalizadorPageComponent`) + vista `[M-08]` con panel de cronogramas, modo `"Todas las actividades"`, calendario mensual navegable, pestaña `Lista` (TanStack Table), modales CRUD/detalle/confirmación y enlaces directos desde `/hitos` y `/hitos/:id`.

### 6.2 Guías Turísticos, Comercios Aliados y Adscripción a Rutas (`feature/07-guias-y-comercios`)
- **Requisitos y diseño:** `[REQ-23]`, `[REQ-24]`, `[REQ-09]` (`sirve`), `[M-11]`, `D-31`.
- **Backend (`src/modules/guias/` — 15 endpoints, `src/modules/comercios/` — 10 endpoints):**
  - **Guías:** CRUD administrativo (`/api/guias`), autogestión (`/api/guias/mi-perfil`), filtros por especialidad, idioma, estado, municipio, ruta, tarifa y trayectoria; gestión de rutas adscritas `sirve` (`/api/guias/:id/rutas` y `/api/guias/mi-perfil/rutas`) garantizando `sirve ⊆ trabaja` sobre rutas fijas activas.
  - **Comercios:** CRUD administrativo (`/api/comercios`), autogestión (`/api/comercios/mi-comercio` y `/horarios`), reutilizando `UbicacionesService` (coordenadas 3D y detección de co-ubicados) y `HorariosService` (`disponible`), ocultando `cuentaBancaria` a terceros.
- **Frontend (`features/guias/`, `features/comercios/` — `/guias`, `/mi-guia`, `/comercios`, `/mi-comercio`):**
  - Directorios consultables con tabla TanStack y filtros en servidor, CRUD para `administrador` y fichas autogestionables para `guia` (`CUENTA → Datos del guía`) y `comercio` (`CUENTA → Datos del comercio`).

### 6.3 Experiencias Turísticas Promocionales (`feature/10-experiencias-promocionales`)
- **Requisitos y diseño:** `[REQ-13]`, `[REQ-14]`, `[REQ-15]`, `[REQ-29]` (promociones vigentes), `D-32`.
- **Backend (`src/modules/experiencias/` — 8 endpoints en `ExperienciasController`):**
  - `GET /api/experiencias/catalogos`, `GET /api/experiencias/vigentes` (`[REQ-29]` en tiempo real por ruta/hito/región), `GET /api/experiencias`, `GET /api/experiencias/:id`, `POST /api/experiencias`, `PATCH /api/experiencias/:id`, `PATCH /api/experiencias/:id/finalizar`, `DELETE /api/experiencias/:id`.
  - Validación estricta de ruta fija activa, guía adscrito en `sirve`, hitos incluidos en `conforma` (no cerrados permanentemente) y protección de fechas/cupo/responsables frente a credenciales emitidas en `credencial_digital`.
- **Frontend (`features/experiencias/` — `/promociones`, `/experiencias`):**
  - Sección dedicada `EXPERIENCIAS` en `ShellComponent` con exploración global en solo lectura (`/promociones`) y gestión acotada por rol/competencia (`/experiencias`), tabla TanStack de 6 columnas y modal de detalle completo.

### 6.4 Incidencias en Ruta y Gestión Institucional (`feature/11-incidencias-en-ruta`)
- **Requisitos y diseño:** `[REQ-18]`, `[REQ-19]`, `[RR-38]`…`[RR-45]`, `D-33`.
- **Backend (`src/modules/incidencias/` — 8 endpoints en `IncidenciasController`):**
  - `GET /api/incidencias/catalogos`, `GET /api/incidencias`, `GET /api/incidencias/:id`, `POST /api/incidencias` (`visitante`, `guia`, `ente_publico`), `PATCH /api/incidencias/:id` (edición acotada del autor en `'preliminar'`), `PATCH /api/incidencias/:id/verificar`, `PATCH /api/incidencias/:id/prorrogar`, `PATCH /api/incidencias/:id/cerrar` (ciclo institucional exclusivo `ente_publico` con competencia territorial `D-20` sobre hitos y vías vía `se_despliega`).
- **Frontend (`features/incidencias/` — `/incidencias`):**
  - Tabla TanStack de 5 columnas, filtros avanzados en servidor (`estadoOperativo`, `nivelSeveridad`, `tipoAfectado`, `vencidos`, `soloMios`, `competencia=mia`), badges semánticos (incluido `Vencido`) y 6 modales (`Ver detalle`, `Reportar`, `Editar preliminar`, `Verificar`, `Prorrogar` y `Cerrar`).

---

## 7. Reportes Desarrollados y Mecanismo de Generación (`REP-04`, `REP-05`, `REP-06`)

De acuerdo con `D-23`, `D-30` y `D-35`, los tres reportes asignados a Freddy Fernández se implementaron como vistas nativas en Angular alimentadas por `ReportesCoberturaController` (`/api/reportes`, 3 endpoints de solo lectura) y exportables directamente a PDF mediante `PdfExportService` (`jspdf` + `jspdf-autotable`).

| ID | Nombre del reporte | Endpoint Backend (`ReportesCoberturaController`) | Ruta Frontend | Roles autorizados | Contenido y salidas clave |
| --- | --- | --- | --- | --- | --- |
| **`REP-04`** | **Cobertura Territorial del Catálogo Patrimonial** | `GET /api/reportes/cobertura-territorial` | `/reportes/cobertura-territorial` | `administrador`, `ente_publico` (acotado por competencia `D-20`) | Jerarquía `estado → municipio → parroquia` con `LEFT JOIN hito` manteniendo parroquias con `0` hitos primero; conteo por estado operativo, filtro `soloSinHitos`, resúmenes por estado/municipio y exportación PDF. |
| **`REP-05`** | **Cobertura de Realidad Aumentada de los Hitos** | `GET /api/reportes/cobertura-ra` | `/reportes/cobertura-ra` | `administrador`, `ente_publico` (acotado por competencia `D-20`) | Catálogo de hitos con conteo de `punto_geoespacial` y códigos 3D (`recurso_tridimensional`), priorizando hitos sin anclajes primero, filtro `soloSinAnclajes`, `%` de cobertura RA por municipio y exportación PDF. |
| **`REP-06`** | **Historial del Visitante** | `GET /api/reportes/historial-visitante` | `/reportes/historial-visitante` | `visitante` (sesión propia), `administrador` (selector de visitante) | Bitácora cronológica y financiera mensual (`recorrido`, `paso`, `credencial_digital`, `evaluacion_experiencia`, monto abonado sin doble conteo) + pestañas de Credenciales, Reseñas e Incidencias reportadas (`reporte_ruta`), exportable a PDF. |

---

## 8. Registro de Acuerdos, Aclaratorias y Decisiones Técnicas

Todas las decisiones de arquitectura y alcance vinculadas a los módulos de Freddy Fernández quedaron formalizadas en `docs/decisiones.md`:

| ID | Decisión aprobada | Motivo y beneficio |
| --- | --- | --- |
| **`D-05`, `D-17`, `D-18`, `D-29`** | Contrato de `feature/04-cronogramas-culturales` (`VA-02`, `[M-08]`): paginado servidor en cronogramas/actividades, localizadores `/hitos/cronogramas` y `/agenda`, vigencia híbrida `fn_finalizar_cronogramas_vencidos()` y competencia territorial `D-20`. | Mantiene paridad con los requisitos de tablas del enunciado, evita dependencias externas de scheduler y respeta el alcance territorial del `ente_publico`. |
| **`D-07`, `D-12`** | Seguridad lógica individual por autor en `sql/freddy_fernandez_seguridad.sql`. | Mantiene trazabilidad clara de autoría en la cadena de despliegue `docker-compose.yml` y Supabase. |
| **`D-31`** | Reglas de `feature/07-guias-y-comercios`: alta exclusiva por `administrador`, autogestión en `/mi-guia` y `/mi-comercio`, bloqueo `409` por historial operativo, `sirve ⊆ trabaja` y ocultamiento de `comercio.cuenta_bancaria` a terceros. | Protege datos bancarios en BD y API, garantiza coherencia geográfica de guías y cierra la deuda de `01-auth` sobre `rv_app`. |
| **`D-32`** | Reglas de `feature/10-experiencias-promocionales`: coherencia estricta (`ruta_turistica` fija activa, `sirve`, `conforma`), protección frente a `credencial_digital`, trigger diferido `[RR-28]` y vistas `/promociones` + `/experiencias`. | Evita inconsistencias con canjes y cupos de `credencial_digital` y habilita consulta `[REQ-29]` en tiempo real. |
| **`D-33`** | Reglas de `feature/11-incidencias-en-ruta`: creación para `visitante`/`guia`/`ente_publico`, ciclo institucional exclusivo `ente_publico` con competencia territorial en hitos y vías (`se_despliega`), edición solo en `'preliminar'` por el autor, sin `DELETE` físico y trigger `fn_reporte_validar()`. | Preserva la auditabilidad institucional y aplica `[RR-38]`…`[RR-45]` en BD y API. |
| **`D-23`, `D-30`, `D-35`** | Reportes nativos en Angular + exportación PDF vía `PdfExportService` para `[REP-04]`, `[REP-05]` y `[REP-06]` sin modificar `sql/`. | Diferencia `[REP-06]` de `[REP-01]` con bitácora financiera mensual y unifica los reportes del equipo. |
| **`D-37`** | Cierre PL/pgSQL y pruebas SQL de Freddy: 5 procedimientos almacenados (`sp_*`), 4 triggers de Feature 07, endurecimiento de `fn_reporte_validar()`, permisos `ON PROCEDURE` y baterías `pruebas_freddy_fernandez_*.sql`. | Cumple la exigencia del enunciado de procedimientos almacenados por integrante y blinda reglas clave directamente en PostgreSQL. |

---

## 9. Evidencia de Calidad, Pruebas y Trazabilidad Gitflow

### 9.1 Verificación técnica ejecutada

| Capa | Herramienta / Script | Cobertura y resultado verificado |
| --- | --- | --- |
| **BD — Triggers y SP PL/pgSQL (en Supabase vivo)** | `sql/freddy_fernandez_triggers.sql` + `sql/pruebas_freddy_fernandez_triggers.sql` | **47/47 casos en verde** (verificados en subtransacciones con `ROLLBACK` en Supabase `rutas-venezuela`, conteos de las 12 tablas intactos antes y después) cubriendo `[RR-08]`, `[RR-11]`–`[RR-13]`, `fn_finalizar_cronogramas_vencidos()`, `D-31` (`guia`/`comercio`/`sirve`/`trabaja`), `[RR-28]`, `[RR-29]`, `[RR-40]`–`[RR-45]`, `D-33` y los 5 `sp_*`. |
| **BD — Seguridad Lógica (en Supabase vivo)** | `sql/freddy_fernandez_seguridad.sql` + `sql/pruebas_freddy_fernandez_seguridad.sql` | **35/35 verificaciones de privilegios en verde** sobre los 6 roles `rv_*` (`has_table_privilege`, `has_column_privilege`, `has_sequence_privilege`, `has_function_privilege`), confirmando ocultamiento de `comercio.cuenta_bancaria`, edición acotada por columna en `guia`/`comercio`/`reporte_ruta`, permisos `EXECUTE` en `sp_*` y revocación total a `PUBLIC`, `anon` y `authenticated`. *(Nota: en Supabase PostgreSQL 17, `postgres` tiene `ADMIN OPTION` con `set_option = false` sobre roles `rv_*`, por lo que los casos `SET ROLE` del script `pruebas_freddy_fernandez_seguridad.sql` corren directo en `psql` local/Docker o vía funciones de privilegios en Supabase.)* |
| **Backend (NestJS)** | `npm run lint` (`oxlint`), `npm run build` (`tsc`) | **0 errores / 0 advertencias** en `oxlint` (181 archivos) y `tsc` en verde; **14 archivos `.spec.ts`** dedicados en `cronogramas`, `guias`, `comercios`, `experiencias`, `incidencias` y `reportes-cobertura`. |
| **Frontend (Angular)** | `npm run lint` (`ng lint`), `npm run test` (`vitest`) | **All files pass linting** y **50 archivos / 119 tests** en verde en el proyecto unificado (incluyendo los **13 archivos `.spec.ts`** de `cronogramas`, `guias`, `comercios`, `experiencias`, `incidencias` y `reportes`). |

### 9.2 Trazabilidad de especificaciones y ramas Gitflow (conservadas)

| Spec | Rama Gitflow | Alcance cubierto |
| --- | --- | --- |
| `docs/specs/04-cronogramas-culturales.md` | `feature/04-cronogramas-culturales` | Cronogramas, actividades culturales, calendario `[M-08]` y vigencia automática (`VA-02`, `REQ-04`, `REQ-32`). |
| `docs/specs/07-guias-y-comercios.md` | `feature/07-guias-y-comercios` | Guías turísticos, especialidades/idiomas, zonas `trabaja`, `sirve`, comercios aliados, ubicación 3D y horarios (`REQ-23`, `REQ-24`, `REQ-09`). |
| `docs/specs/10-experiencias-promocionales.md` | `feature/10-experiencias-promocionales` | Experiencias promocionales, `incluye`, coherencia con ruta/guía/hitos y promociones vigentes (`REQ-13`…`REQ-15`, `REQ-29`). |
| `docs/specs/11-incidencias-en-ruta.md` | `feature/11-incidencias-en-ruta` | Reportes de incidencias en hitos/vías y ciclo institucional verificar/prorrogar/cerrar (`REQ-18`, `REQ-19`, `RR-38`…`RR-45`). |
| `docs/specs/13-reportes-cobertura-e-historial.md` | `feature/13-reportes-cobertura-e-historial` | Reportes nativos web + exportación PDF (`REP-04`, `REP-05`, `REP-06`). |
| *(SQL procedimientos, triggers y pruebas)* | `feature/freddy-procedimientos-y-pruebas-sql` | 5 procedimientos almacenados (`sp_*`), 4 triggers de Feature 07, endurecimiento `fn_reporte_validar()`, seguridad `ON PROCEDURE`, 82 casos de prueba SQL y documento de Segunda Entrega (`D-37`). |
