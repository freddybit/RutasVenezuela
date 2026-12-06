# RutasVenezuela — Contribución Individual para la Segunda Entrega

- **Proyecto:** *Plataforma de Rutas Turísticas y Culturales de Venezuela (RutasVenezuela)*
- **Universidad:** Universidad Católica Andrés Bello (UCAB) · Sistemas de Bases de Datos · Grupo 6
- **Entrega:** Segunda Entrega — Sistema de Base de Datos Transaccional (OLTP) y Aplicación Web
- **Integrante:** **Gabriel Bracho**
- **Rama de integración:** `develop` (con 8 ramas `feature/*` trazables conservadas)

---

## Resumen Ejecutivo de Aportes

Este documento consolida la contribución técnica individual de **Gabriel Bracho** para la Segunda Entrega, cubriendo de punta a punta las cuatro capas exigidas en la Sección 2.2 del enunciado (*Base de Datos OLTP*, *Integridad y PL/pgSQL*, *Seguridad Lógica* y *Aplicación Web + Reportes*):

| Dimensión | Contribución individual (Gabriel Bracho) | Alcance total del proyecto |
| --- | --- | --- |
| **Modelo relacional y DDL** | **16 tablas** y **16 secuencias** en `sql/gabriel_bracho.sql` (sincronizadas en `create.sql`, `alter.sql`, `drop.sql`) | 45 tablas en PostgreSQL |
| **Carga de datos de prueba** | **461 registros** semilla venezolanos distribuidos en las 16 tablas propias (`sql/insert.sql`) | ~1,415 registros totales |
| **Automatización PL/pgSQL** | **14 funciones**, **17 triggers** (`CONSTRAINT DEFERRABLE` y `BEFORE/AFTER`, con `SECURITY DEFINER`) y **3 procedimientos almacenados** (`CREATE PROCEDURE`) + 22 reglas `CHECK`/`UNIQUE` | Reglas `[RR-02]`…`[RR-67]` |
| **Seguridad lógica en BD** | **6 roles de grupo** (`rv_*`) con revocación previa a `PUBLIC`/`anon`/`authenticated`, privilegios a nivel de columna y control de secuencias, funciones y procedimientos almacenados | Mínimo privilegio por actor |
| **API Backend (NestJS)** | **59 endpoints REST** en 8 controladores (`hitos`, `ubicaciones`, `visitantes`, `pasaporte`, `rutas`, `credenciales`, `resenas`, `reportes`) | API modular NestJS 12 |
| **Aplicación Web (Angular)** | **14 páginas/flujos funcionales**, rediseño visual Azul Orinoco + Oro (`D-16`), componentes UI avanzados (`FilterBar`, `ToastService`, QR SVG, paleta `Ctrl K`, galería fotográfica) e infraestructura de exportación PDF (`PdfExportService`) | SPA Angular 22 unificada |
| **Reportes integrados** | **3 reportes web + PDF** (`REP-01` Expediente Visitante, `REP-02` Cobertura de Rutas, `REP-03` Catálogo 3D / Afluencia) | 6 de 9 reportes implementados |
| **Pruebas automatizadas** | **44 pruebas SQL de triggers y procedimientos** + **32 pruebas SQL de seguridad** + cobertura unitaria Vitest integrada (**44 archivos BE / 256 tests**, **47 archivos FE / 114 tests**) | Suite unificada 100% en verde |

---

## 1. Ambiente de Desarrollo Unificado y Arquitectura Técnica

Todo el equipo trabaja sobre un ambiente unificado para garantizar interoperabilidad entre los módulos de los tres integrantes:

| Capa | Tecnología y versión | Rol en la arquitectura |
| --- | --- | --- |
| **SGBD Relacional (OLTP)** | **PostgreSQL 17 / Supabase** (con soporte Docker local vía `rutas-venezuela-backend/docker-compose.yml`) | Núcleo transaccional OLTP: esquema relacional, restricciones declarativas, triggers PL/pgSQL, procedimientos almacenados y seguridad por roles. |
| **Backend API** | **NestJS `12.6.3`**, **TypeORM `1.1.3`**, driver **`pg 8.23.1`**, ESM, `class-validator 0.15.1` | Capa de servicios REST, validación DTO, guards por rol (`AuthBasicaGuard`, `RolesGuard`), manejo uniforme de excepciones PostgreSQL (`DatabaseExceptionFilter`) y consultas parametrizadas. |
| **Frontend Web** | **Angular `22.3.0`** (standalone, signals), **TanStack Table `@tanstack/angular-table 9.3.2`**, **Tailwind CSS 4** | Interfaz web responsiva siguiendo Paleta A (*Azul Orinoco `#14365D` + Oro `#F2B705`*, `D-16`), con tablas paginadas, ordenadas y filtradas del lado del servidor (`D-03`). |
| **Reportes y PDF** | **Reportes web nativos + `jspdf 4.2.1` + `jspdf-autotable 5.0.9`** (`D-23`, `D-30`) | Vistas de consulta gerencial y operativa integradas en Angular con exportación directa a PDF mediante importación dinámica (`PdfExportService`). |
| **Calidad y Pruebas** | **Vitest**, **`oxlint`** (BE), **`angular-eslint`** (FE), y baterías transaccionales `psql` (`ROLLBACK`) | Validación continua de reglas de negocio, seguridad, accesibilidad de plantillas y builds sin errores. |

### Flujo de interacción en tiempo real

1. El usuario inicia sesión (`/login` o `/registro`) y la SPA almacena la sesión en `sessionStorage` (`D-21`, `D-22`). Un interceptor HTTP (`auth-headers.interceptor.ts`) adjunta `X-Usuario-Id` y `X-Rol` en cada petición.
2. En el backend, `AuthBasicaGuard` y `RolesGuard` validan la identidad contra PostgreSQL y autorizan el acceso por perfil; los servicios ejecutan transacciones ACID y consultas paginadas.
3. PostgreSQL aplica en tiempo real las restricciones `CHECK`, `UNIQUE`, claves foráneas, triggers PL/pgSQL (incluidos recálculos `SECURITY DEFINER` de pasaporte, contadores y vigencias) y los privilegios definidos para los roles `rv_*`. Si una regla de integridad se viola, `DatabaseExceptionFilter` traduce el error de PostgreSQL (`[RR-xx]`) en una respuesta HTTP clara (`400`, `403`, `404` o `409`) que el frontend muestra al usuario.

---

## 2. Ajustes al Modelo Entidad–Relación (Primera → Segunda Entrega)

Durante la implementación OLTP se realizaron ajustes puntuales y documentados (`docs/decisiones.md`) para asegurar consistencia entre el modelo ER, los triggers y los flujos transaccionales, sin alterar la autoría ni romper `sql/insert.sql`:

1. **Sincronización de `paso.validado` (`D-25`):** Se incorporó la columna `paso.validado BOOLEAN NOT NULL DEFAULT TRUE` en `sql/create.sql` y `sql/gabriel_bracho.sql`. Esto permite que el `ente_publico` audite e invalide sellos presenciales irregulares (`validado = FALSE`) sin eliminar el registro físico (`REQ-20` inmutabilidad), disparando automáticamente la revocación de rangos/logros si corresponde (`RR-64`, `RR-67`).
2. **Coordenadas 3D con tipos numéricos primitivos:** En estricto apego al enunciado (pág. 2), `ubicacion_geografica` modela la tridimensionalidad usando únicamente decimales estándar (`latitud NUMERIC(8,6)`, `longitud NUMERIC(9,6)`, `elevacion_sobre_nivel_mar NUMERIC(7,2)`, `altura_dentro_estructura NUMERIC(6,2)`), sin extensiones espaciales ni tipos geométricos nativos. Su clave única compuesta de 4 atributos permite co-ubicación vertical (dos o más hitos en un mismo edificio a distinta altura interna).
3. **Categorización multivaluada normalizada (`D-25`):** En lugar de crear tablas catálogo adicionales fuera del ER, la aplicación normaliza `hito_categoria.categoria` (`.trim().toLowerCase()`) y deriva automáticamente `dia_semana` en UTC a partir de `fecha` en los registros de días especiales de `cuenta_con`.
4. **Distinción formal entre borrado lógico y borrado físico:**
   - **Borrado lógico (cambio de estado):** `hito` → `'cerrado permanentemente'`; `visitante` y `pasaporte_turistico` → `'inactivo'`; `ruta_turistica` → `'inactiva'`; `credencial_digital` → `'cancelado'` / `'vencido'`; `evaluacion_experiencia` → `'oculta por moderación'`.
   - **Borrado físico controlado:** `ubicacion_geografica` únicamente cuando no tiene referencias en `hito`, `comercio` ni `parada_transporte` (`REQ-03`); `ruta_favorita` al desmarcar favorita (`REQ-27`); `conforma` al editar hitos de una ruta; y catálogos `rango_explorador` / `insignia_turistica` solo cuando no han sido alcanzados.

---

## 3. Autoría de Scripts DDL y Tablas de Base de Datos (`DROP`, `CREATE`, `ALTER`, `INSERT`)

### 3.1 Scripts SQL bajo autoría de Gabriel Bracho

| Archivo SQL | Propósito y autoría |
| --- | --- |
| `sql/gabriel_bracho.sql` | Script modular autocontenido con las **16 secuencias**, **16 tablas** y sus sentencias `ALTER SEQUENCE ... OWNED BY` y `ALTER TABLE ... ADD CONSTRAINT FOREIGN KEY` correspondientes a los Módulos 1, 3, 6, 8, 9 y VA-01. |
| `sql/create.sql`, `sql/alter.sql`, `sql/drop.sql` | Scripts unificados del equipo donde se encuentran integradas con comentarios `-- Autor: Gabriel Bracho` las 16 tablas, secuencias, claves foráneas y sentencias de eliminación ordenada. |
| `sql/insert.sql` | Carga inicial de datos de prueba; **461 filas** pertenecen a las 16 tablas bajo responsabilidad de Gabriel Bracho. |
| `sql/gabriel_bracho_triggers.sql` | Automatización PL/pgSQL (**14 funciones, 17 triggers y 3 procedimientos almacenados**). |
| `sql/gabriel_bracho_seguridad.sql` | Seguridad lógica basada en roles (`NOLOGIN`), privilegios mínimos por tabla/columna, secuencias, funciones, procedimientos almacenados y revocación Supabase (`anon`/`authenticated`). |
| `sql/pruebas_gabriel_bracho_triggers.sql` | Batería reproducible de **44 casos de prueba** transaccionales para validar todos los triggers y procedimientos almacenados. |
| `sql/pruebas_gabriel_bracho_seguridad.sql` | Batería reproducible de **32 casos de prueba** (`SET ROLE`) para validar permisos positivos y denegaciones por rol, columna y rutina. |

### 3.2 Detalle de las 16 tablas, claves, restricciones declarativas y carga inicial (`insert.sql`)

| Módulo | Tabla (`secuencia`) | Clave primaria / alternas (`UNIQUE`) | Reglas declarativas (`CHECK`) | Filas en `insert.sql` |
| --- | --- | --- | --- | ---: |
| **Mód. 1** | `ubicacion_geografica` (`seq_ubicacion_geografica`) | PK `id_ubicacion_geografica`; UQ `(latitud, longitud, elevacion_sobre_nivel_mar, altura_dentro_estructura)` | `[RR-02]` Latitud `[-90, 90]`, longitud `[-180, 180]`, altura `>= 0` | **60** |
| **Mód. 1** | `hito` (`seq_hito`) | PK `id_hito`; UQ `(id_parroquia, nombre_hito)` | `[RR-04]` Estado en 4 valores válidos (`disponible`, `en restauración`, `clausurado temporalmente`, `cerrado permanentemente`) | **20** |
| **Mód. 1** | `hito_categoria` (`seq_hito_categoria`) | PK `id_hito_categoria`; UQ `(id_hito, categoria)` | `ON DELETE CASCADE` desde `hito` | **38** |
| **Mód. 1** | `cuenta_con` (`seq_cuenta_con`) | PK `id_cuenta_con`; UQ `(id_hito, id_horario)` | `[RR-07]` `dia_especial = (fecha IS NOT NULL)` | **48** |
| **Mód. 9** | `visitante` (`seq_visitante`) | PK `id_visitante`; UQ `cedula_pasaporte`; UQ `id_perfil` (`[RR-53]`) | `[RR-54]` `estado_cuenta IN ('activo','inactivo')`; `grupo_sanguineo` ABO/Rh válido | **20** |
| **Mód. 3** | `ruta_turistica` (`seq_ruta_turistica`) | PK `id_ruta_turistica`; UQ `(id_municipio, nombre_recorrido)` | `[RR-16]` Estado `activa`/`inactiva`, `duracion > 0`; `[RR-18]` `recorridos_realizados >= 0` | **20** |
| **Mód. 3** | `conforma` (`seq_conforma`) | PK `id_conforma`; UQ `(id_ruta_turistica, id_hito)`; UQ `(id_ruta_turistica, orden)` | `[RR-19]` `orden >= 1` y unicidad de posición | **44** |
| **Mód. 6** | `credencial_digital` (`seq_credencial_digital`) | PK `id_credencial_digital`; UQ `codigo_credencial` | `[RR-31]` XOR hito/experiencia (`num_nonnulls = 1`); `[RR-33]` estado, `beneficiarios >= 1`, `monto >= 0`; `[RR-34]` coherencia validador/fecha canje; `[RR-36]` fecha canje = fecha credencial | **20** |
| **Mód. 8** | `recorrido` (`seq_recorrido`) | PK `id_recorrido`; UQ `(id_visitante, id_ruta_turistica)` | `[RR-46]` `completado = (fecha_completado IS NOT NULL)` | **27** |
| **Mód. 8** | `paso` (`seq_paso`) | PK `id_paso`; UQ `(id_visitante, id_hito)` | Sello presencial único por visitante e hito + bandera `validado BOOLEAN` | **42** |
| **Mód. 8** | `evaluacion_experiencia` (`seq_evaluacion_experiencia`) | PK `id_evaluacion_experiencia`; UQ `codigo_resenia` | `[RR-49]` XOR hito/ruta (`num_nonnulls = 1`); `[RR-50]` calificación e índice seguridad `[1..5]`, estado `visible`/`oculta por moderación` | **20** |
| **VA-01** | `rango_explorador` (`seq_rango_explorador`) | PK `id_rango_explorador`; UQ `nombre_rango`; UQ `sellos_minimos` (`[RR-61]`) | `[RR-61]` `sellos_minimos >= 0` | **5** |
| **VA-01** | `pasaporte_turistico` (`seq_pasaporte_turistico`) | PK `id_pasaporte_turistico`; UQ `codigo_pasaporte`; UQ `id_visitante` (`[RR-62]`) | `[RR-63]` `estado_pasaporte IN ('activo','inactivo')` | **20** |
| **VA-01** | `insignia_turistica` (`seq_insignia_turistica`) | PK `id_insignia_turistica`; UQ `titulo_insignia` | `[RR-66]` Exclusividad de regla por `'categoría'` vs `'ruta'` | **20** |
| **VA-01** | `logro` (`seq_logro`) | PK `id_logro`; UQ `(id_pasaporte_turistico, id_insignia_turistica)` | FK a `pasaporte_turistico` e `insignia_turistica` | **34** |
| **VA-01** | `ruta_favorita` (`seq_ruta_favorita`) | PK `id_ruta_favorita`; UQ `(id_visitante, id_ruta_turistica)` | `ON DELETE CASCADE` desde `ruta_turistica` | **23** |
| **Total** | **16 tablas · 16 secuencias** | — | — | **461** |

### 3.3 Coherencia y realismo de los datos de prueba venezolanos

Los **461 registros** cargados representan escenarios turísticos reales de Venezuela distribuidos en múltiples entidades federales (Distrito Capital, Miranda, Mérida, Falcón, Zulia, Bolívar, Nueva Esparta, Sucre, Lara, Trujillo, entre otras):
- **Ubicaciones e Hitos:** Monumentos y espacios emblemáticos con coordenadas decimales reales (e.g., *Panteón Nacional*, *Plaza Bolívar de Caracas*, *Casa Natal del Libertador*, *Teleférico Warairarepano*, *Catedral de Caracas*, *Castillo San Carlos de Borromeo*, *Médanos de Coro*, etc.), incluyendo estructuras compartiendo coordenada horizontal a distinta altura interna, hitos de libre acceso vs. pagados con horarios regulares/especiales y categorías variadas.
- **Rutas y Secuencia Mixta:** 20 rutas (fijas curadas y dinámicas creadas por visitantes) con paradas de transporte (`usa`) intercaladas con hitos (`conforma`) en secuencia continua `1..N`, además de redes viales asociadas (`se_despliega`) y rutas favoritas.
- **Visitantes, Pasaporte y Gamificación:** 20 visitantes nacionales e internacionales con grupos sanguíneos, teléfonos de emergencia y necesidades reales de accesibilidad; 5 rangos progresivos (`0` sellos en adelante); 20 pasaportes; 20 insignias por categoría/ruta; 42 sellos en `paso`; 27 recorridos; 34 logros acreditados; 20 credenciales en distintos estados (`emitido`, `canjeado`, `cancelado`, `vencido`); y 20 reseñas verificadas.

---

## 4. Automatización de Reglas de Integridad en PostgreSQL (PL/pgSQL)

Toda regla de integridad explícita (`[RR-xx]`) que involucra múltiples filas, tablas cruzadas o sincronización automática fue implementada directamente en el SGBD mediante funciones y triggers en `sql/gabriel_bracho_triggers.sql`.

### 4.1 Inventario de Funciones, Triggers y Procedimientos Almacenados (`sql/gabriel_bracho_triggers.sql`)

| # | Función PL/pgSQL | Trigger(s) y tabla(s) | Tipo / Modo | Regla automatizada |
| --- | --- | --- | --- | --- |
| 1 | `fn_validar_hito_horario_obligatorio()` | `trg_hito_horario_obligatorio` (`hito`), `trg_cuenta_con_horario_obligatorio` (`cuenta_con`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-05]`**: Todo hito con `libre_acceso = FALSE` debe tener `>= 1` horario en `cuenta_con` al cierre de la transacción. |
| 2 | `fn_validar_hito_categoria_obligatoria()` | `trg_hito_categoria_obligatoria` (`hito`), `trg_hito_categoria_minimo` (`hito_categoria`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-06]`**: Todo hito debe poseer `>= 1` categoría temática en `hito_categoria`. |
| 3 | `fn_validar_ruta_composicion_minima()` | `trg_ruta_composicion_minima` (`ruta_turistica`), `trg_conforma_composicion_minima` (`conforma`), `trg_se_despliega_composicion_minima` (`se_despliega`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-15]`**: Toda ruta requiere al menos 2 hitos en `conforma` y al menos 1 vía en `se_despliega`. |
| 4 | `fn_validar_conforma_orden_consecutivo()` | `trg_conforma_orden_consecutivo` (`conforma`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-17]` / `[RR-19]`**: Secuencia unificada `conforma ∪ usa` consecutiva desde `1` hasta `N` sin saltos ni colisiones de posición entre hitos y paradas. |
| 5 | `fn_validar_ruta_creador_visitante()` | `trg_validar_ruta_creador_visitante` (`ruta_turistica`) | `BEFORE INSERT OR UPDATE` | Impide en BD que `rv_visitante` cree o altere rutas institucionales fijas (`id_visitante_creador IS NULL`). |
| 6 | `fn_validar_credencial_digital()` | `trg_validar_credencial_digital` (`credencial_digital`) | `BEFORE INSERT OR UPDATE` (`SECURITY DEFINER`) | **`[RR-32]`** (hito con `libre_acceso = FALSE`), **`[RR-37]`** (cupo y rango `[fecha_activacion, fecha_vencimiento]`), **`[RR-35]`** (validador guía/comercio responsable) y **`[RR-36]`** (canje dentro del horario regular o fecha especial en `cuenta_con` + `horario`). |
| 7 | `fn_validar_recorrido_completado()` | `trg_validar_recorrido_completado` (`recorrido`) | `BEFORE INSERT OR UPDATE` | **`[RR-47]`**: Un recorrido `completado = TRUE` exige un registro válido en `paso` (`validado = TRUE`, `fecha_paso <= fecha_completado`) para cada hito de la ruta. |
| 8 | `fn_actualizar_recorridos_realizados()` | `trg_actualizar_recorridos_realizados` (`recorrido`) | `AFTER INSERT OR UPDATE OR DELETE` (`SECURITY DEFINER`) | **`[RR-18]`**: Mantiene sincronizado el contador derivado `ruta_turistica.recorridos_realizados`. |
| 9 | `fn_validar_evaluacion_experiencia()` | `trg_validar_evaluacion_experiencia` (`evaluacion_experiencia`) | `BEFORE INSERT OR UPDATE` | **`[RR-51]`**: Un visitante solo puede reseñar una ruta completada o un hito con sello presencial válido, máximo una vez por destino. |
| 10 | `fn_recalcular_pasaporte_visitante(NUMERIC)` | Procedimiento invocado por triggers y por administración | `FUNCTION` (`SECURITY DEFINER`) | **`[RR-64]` y `[RR-67]`**: Cuenta sellos válidos (`paso.validado = TRUE`), asigna el mayor `rango_explorador` aplicable, otorga insignias ganadas en `logro` y revoca logros si un sello es invalidado (`<->`). |
| 11 | `fn_gestionar_pasaporte_visitante()` | `trg_gestionar_pasaporte_visitante` (`visitante`) | `AFTER INSERT OR UPDATE OF estado_cuenta` (`SECURITY DEFINER`) | **`[RR-62]` y `[RR-63]`**: Abre automáticamente el `pasaporte_turistico` (`RV-P-xxxxxx`, rango inicial) al registrar un visitante y sincroniza su estado `activo`/`inactivo`. |
| 12 | `fn_validar_estado_pasaporte()` | `trg_validar_estado_pasaporte` (`pasaporte_turistico`) | `BEFORE INSERT OR UPDATE` | **`[RR-63]`**: Garantiza que `estado_pasaporte` coincida siempre con `visitante.estado_cuenta`. |
| 13 | `fn_trg_paso_actualizar_pasaporte()` | `trg_paso_actualizar_pasaporte` (`paso`) | `AFTER INSERT OR UPDATE OR DELETE` (`SECURITY DEFINER`) | Dispara `fn_recalcular_pasaporte_visitante()` ante cada nuevo sello o invalidación antifraude. |
| 14 | `fn_trg_recorrido_actualizar_pasaporte()` | `trg_recorrido_actualizar_pasaporte` (`recorrido`) | `AFTER INSERT OR UPDATE OR DELETE` (`SECURITY DEFINER`) | Dispara `fn_recalcular_pasaporte_visitante()` cuando un recorrido cambia su estado de completado. |

#### Procedimientos almacenados de negocio (`CREATE PROCEDURE` — Bloque 2.4)

| # | Procedimiento (`CALL sp_*`) | Parámetros | Roles autorizados | Regla / Comportamiento automatizado |
| --- | --- | --- | --- | --- |
| 1 | `sp_auditar_sello_paso` | `p_id_paso NUMERIC(10,0)`, `p_validado BOOLEAN` | `rv_administrador`, `rv_ente_publico`, `rv_app` | **`[REQ-20]` / `[VA-01]`:** Valida la existencia del sello en `paso` y actualiza `validado`, disparando automáticamente el recálculo de rango y logros del pasaporte (`[RR-64]`, `[RR-67]`). |
| 2 | `sp_canjear_credencial_digital` | `p_codigo_credencial VARCHAR(20)`, `p_id_perfil_valida NUMERIC(10,0)`, `p_fecha_hora_canje TIMESTAMP` | `rv_administrador`, `rv_guia`, `rv_comercio`, `rv_app` | **`[REQ-17]` / `[RR-34]`–`[RR-37]`:** Bloquea la fila con `FOR UPDATE`, valida estado `'emitido'` (evita doble canje) y ejecuta el canje disparando los `CHECK` y `trg_validar_credencial_digital`. |
| 3 | `sp_cerrar_recorrido_ruta` | `p_id_visitante NUMERIC(10,0)`, `p_id_ruta_turistica NUMERIC(10,0)`, `p_fecha_completado TIMESTAMP` | `rv_administrador`, `rv_visitante`, `rv_app` | **`[REQ-20]` / `[RR-46]`–`[RR-47]` / `[RR-18]`:** Completa o inserta el `recorrido` verificando no duplicar cierre y disparando sellos obligatorios, contador `recorridos_realizados` e insignias por ruta (`[RR-67]`). |

### 4.2 Patrones técnicos destacados

- **`CONSTRAINT TRIGGER DEFERRABLE INITIALLY DEFERRED`:** Permite insertar transaccionalmente una entidad padre (`hito` o `ruta_turistica`) junto con sus relaciones mínimas obligatorias (`hito_categoria`, `cuenta_con`, `conforma`, `se_despliega`) y evaluar las cardinalidades al hacer `COMMIT`.
- **`SECURITY DEFINER` con `SET search_path = public, pg_temp`:** Permite que roles con privilegios mínimos (como `rv_visitante` insertando en `paso` o `recorrido`, o `rv_guia`/`rv_comercio` validando en `credencial_digital`) ejecuten actualizaciones derivadas sobre `pasaporte_turistico`, `logro` o `ruta_turistica` sin concederles `INSERT`/`UPDATE`/`DELETE` directo sobre esas tablas.
- **Pruebas SQL reproducibles:** `sql/pruebas_gabriel_bracho_triggers.sql` contiene **44 casos** (entre positivos `PASA` y negativos `FALLA`) encerrados en transacciones con `SET CONSTRAINTS ALL IMMEDIATE` y `ROLLBACK`.

---

## 5. Diseño e Implementación de Seguridad Lógica en Base de Datos

La seguridad lógica está implementada íntegramente en PostgreSQL mediante `sql/gabriel_bracho_seguridad.sql` bajo el **principio de mínimo privilegio**, sin utilizar `TRUNCATE`, `REFERENCES` ni `TRIGGER` para roles de aplicación, y revocando previamente todo permiso por defecto a `PUBLIC` y a los roles de Supabase (`anon` y `authenticated`).

### 5.1 Matriz de roles y privilegios (`rv_*`)

| Rol de grupo (`NOLOGIN`) | Alcance de lectura (`SELECT`) | Alcance de escritura (`INSERT` / `UPDATE` / `DELETE`) y restricciones por columna | Secuencias (`USAGE`) y Rutinas (`EXECUTE`) |
| --- | --- | --- | --- |
| **`rv_administrador`** | Acceso total (`SELECT`) sobre las 16 tablas | Control DML completo (`INSERT`, `UPDATE`, `DELETE`) sobre las 16 tablas | `USAGE` en las 16 secuencias; `EXECUTE` en `fn_recalcular_pasaporte_visitante`, `sp_auditar_sello_paso`, `sp_canjear_credencial_digital` y `sp_cerrar_recorrido_ruta` |
| **`rv_app`** | Acceso total (`SELECT`) sobre las 16 tablas (cuenta de servicio de la API) | Control DML completo (`INSERT`, `UPDATE`, `DELETE`) sobre las 16 tablas | `USAGE` en las 16 secuencias; `EXECUTE` en `fn_recalcular_pasaporte_visitante`, `sp_auditar_sello_paso`, `sp_canjear_credencial_digital` y `sp_cerrar_recorrido_ruta` |
| **`rv_ente_publico`** | Lectura de catálogos e información completa de `visitante` | **Solo `UPDATE` por columna:** `hito(estado_operativo)` y `paso(validado)` para auditoría antifraude. Sin `INSERT` ni `DELETE` | Sin uso directo de secuencias; `EXECUTE` en `sp_auditar_sello_paso` |
| **`rv_visitante`** | Catálogos públicos, su propia información y tablas operativas | `INSERT` en `visitante`, `ruta_turistica` (solo dinámicas), `conforma`, `credencial_digital`, `recorrido`, `evaluacion_experiencia`, `paso` (inmutable), `ruta_favorita`.<br>**`UPDATE` por columna:** `visitante(telefono_emergencia, idioma_nativo, pais_origen, especificaciones_accesibilidad, estado_cuenta)`, `credencial_digital(estado_pase)`, `evaluacion_experiencia(calificacion, indice_seguridad, opinion)`.<br>**`DELETE` físico** únicamente en `conforma` y `ruta_favorita`. **Cero DML** en `pasaporte_turistico`, `logro`, `rango_explorador`, `insignia_turistica`. | `USAGE` únicamente en las 8 secuencias donde inserta; `EXECUTE` en `sp_cerrar_recorrido_ruta` |
| **`rv_guia`** | Catálogos públicos y **lectura por columna en `visitante`** (excluye `grupo_sanguineo` y `telefono_emergencia` por privacidad médica) | **Solo `UPDATE` por columna:** `credencial_digital(estado_pase, id_perfil_valida, fecha_hora_canje)` para validar/cancelar pases en punto de control (`REQ-17`) | Sin uso directo de secuencias; `EXECUTE` en `sp_canjear_credencial_digital` |
| **`rv_comercio`** | Catálogos públicos y **lectura por columna en `visitante`** (excluye `grupo_sanguineo` y `telefono_emergencia`) | **Solo `UPDATE` por columna:** `credencial_digital(estado_pase, id_perfil_valida, fecha_hora_canje)` en punto de control | Sin uso directo de secuencias; `EXECUTE` en `sp_canjear_credencial_digital` |

- **Verificación automatizada:** `sql/pruebas_gabriel_bracho_seguridad.sql` ejecuta **32 casos de prueba** (`S01`–`S32`) con `SET ROLE`, verificando lecturas permitidas, bloqueos de datos médicos a guías/comercios, bloqueos por columna (`UPDATE hito SET nombre_hito`, `UPDATE visitante SET cedula_pasaporte`), inmutabilidad de `paso`, `EXECUTE` en procedimientos almacenados y ejecución segura vía `SECURITY DEFINER`.
- **Respaldo en API:** Además de los permisos en PostgreSQL, los controladores NestJS aplican `@Roles(...)`, propiedad de recursos (ej. rutas dinámicas, credenciales y reseñas propias; experiencias asignadas al guía/comercio) y competencia territorial de `ente_publico` (`D-20`).

---

## 6. Implementación de Módulos de Aplicación (CRUD, Interfaces y Algoritmos)

Cada feature fue especificada previamente en `docs/specs/` (metodología *Spec-Driven Development*) y materializada en backend y frontend con tablas paginadas, ordenamiento dinámico por columna y búsqueda avanzada en servidor.

### 6.1 Hitos Patrimoniales y Ubicaciones 3D (`feature/03-hitos-patrimoniales`)
- **Requisitos:** `[REQ-02]`, `[REQ-03]`, `[M-06]`, `[D-18]`, `[D-20]`, `[D-25]`.
- **Backend (`src/modules/hitos/` — 13 endpoints en `HitosController` y `UbicacionesController`):**
  - Consulta paginada con filtros territoriales en cascada (`estado` → `municipio` → `parroquia`), categoría, estado operativo, libre acceso y `competencia=mia` (`D-20`).
  - Alta/edición transaccional de hitos con reutilización o creación de coordenadas 3D (`ubicacion_geografica`), asignación de categorías normalizadas y horarios regulares o fechas especiales (`cuenta_con`).
  - Detección de **hitos co-ubicados en la misma coordenada 3D** (`alturaDentroEstructura`) y verificación previa de unicidad por parroquia (`GET /api/hitos/verificar-nombre`).
  - Cambio de estado operativo (`administrador` y `ente_publico` dentro de su competencia) respetando el disparo de cancelación automática de actividades (`RR-12`).
  - Gestión administrativa de **Ubicaciones 3D** (`/api/ubicaciones`): consulta de usos cruzados (`hito` + `comercio` + `parada_transporte`), recalibración y borrado físico seguro solo cuando no tiene dependencias.
- **Frontend (`features/hitos/` — `/hitos`, `/hitos/nuevo`, `/hitos/:id`, `/hitos/:id/editar`):**
  - Pestañas para `administrador` (*Catálogo de hitos* y *Ubicaciones 3D*), filtros dependientes, modo `Tabla` / `Galería visual` con fotografías curadas y ficha de detalle con mapa de datos 3D, horarios, co-ubicación vertical y enlace directo a cronogramas (`M-08`).

### 6.2 Visitantes, Accesibilidad y Pasaporte Turístico Digital (`feature/05-visitantes-y-pasaporte`)
- **Requisitos:** `[REQ-22]`, `[VA-01]`, `[REQ-31]`, `[M-07]`, `[D-26]`.
- **Backend (`src/modules/visitantes/` y `src/modules/pasaporte/`):**
  - `VisitantesController` (9 endpoints): auto-registro público transaccional (`POST /api/visitantes/registro` creando `perfil` + `visitante` y activando apertura automática de pasaporte `[RR-62]`), autogestión de perfil/accesibilidad (`/mi-perfil`), listado/edición y cambio de estado lógico (`activo`/`inactivo`) para administración.
  - `PasaporteController`: vista integral del pasaporte (`rangoActual`, `siguienteRango` con sellos faltantes, progreso de insignias y sugerencia de próximo hito), más CRUD administrativo de catálogos de **Rangos** (`/api/pasaporte/rangos`) e **Insignias** (`/api/pasaporte/insignias`, con exclusividad `[RR-66]`).
- **Frontend (`/registro`, `/perfil`, `/pasaporte`, `/visitantes`):**
  - Flujo público de registro enlazado desde `/login` con inicio de sesión inmediato.
  - Pantalla de Pasaporte Digital (`[M-07]`) con cabecera de libreta oficial, barra de avance de rango, tarjetas de insignias desbloqueadas/en curso y bitácora con vista dual (`Tabla detallada` / `Vista timbres`).

### 6.3 Rutas Turísticas y Simulador ETA Multimodal (`feature/08-rutas-turisticas`)
- **Requisitos:** `[REQ-08]`, `[REQ-09]`, `[REQ-26]`, `[REQ-27]`, `[REQ-30]`, `[D-27]`.
- **Backend (`src/modules/rutas/` — 8 endpoints en `RutasController`):**
  - Listado avanzado con filtros por región, categoría temática, dificultad, tipo (fija/dinámica), favoritas y rutas asignadas al guía (`sirve`).
  - **Algoritmo de compactación de secuencia unificada (`conforma ∪ usa`):** al crear o editar hitos de una ruta, preserva las posiciones `usa.orden_parada` existentes y ubica los hitos en los slots consecutivos `1..N` satisfaciendo `[RR-17]`/`[RR-19]` sin sobrescribir paradas.
  - Consulta de cobertura de sellos del visitante por ruta, presencia inversa (`GET /api/rutas/por-hito/:idHito`), gestión de rutas favoritas y cálculo dinámico de **ETA** considerando hora de salida, modo de transporte, frecuencias de paradas e incidencias activas en vías/hitos.
- **Frontend (`/rutas`, `/rutas/:id`):**
  - Constructor interactivo de rutas (fijas para administrador; dinámicas a medida para visitante con ordenamiento de hitos y selección de vías `se_despliega`), vista `Tabla` / `Galería visual`, y ficha detalle con línea de tiempo vertical conectada `conforma ∪ usa` y **simulador interactivo de ETA**.

### 6.4 Recorridos Efectivos, Credenciales Digitales y Reseñas Verificadas (`feature/12-recorridos-credenciales-y-resenas`)
- **Requisitos:** `[REQ-16]`, `[REQ-17]`, `[REQ-20]`, `[REQ-21]`, `[REQ-29]`, `[D-28]`, `[RR-36]`.
- **Backend (`PasaporteModule` ampliado, `CredencialesModule` — 7 endpoints, `ResenasModule` — 5 endpoints):**
  - **Sellos y Recorridos:** estampado de sello presencial (`POST /api/pasaporte/sellos`), auditoría antifraude por `ente_publico`/`administrador` (`PATCH /api/pasaporte/sellos/:idPaso/invalidar`), y cierre oficial de recorrido (`POST /api/pasaporte/recorridos/:idRuta/completar`, validado por `[RR-47]`).
  - **Credenciales Digitales:** emisión (`[RR-31]` XOR hito pagado / experiencia vigente), verificación integral de accesibilidad/horarios/promociones (`GET /api/credenciales/verificar/:codigo`), canje atómico con resolución de `id_perfil` del guía/comercio (`D-28`), cancelación desde visitante, punto de control (`guia`/`comercio`) o administrador, y consulta auditable que incluye credenciales de hitos (`cd.id_hito IS NOT NULL`) en todos sus estados (`emitido`, `canjeado`, `cancelado`, `vencido`).
  - **Reseñas Verificadas:** consulta de destinos elegibles (`[RR-51]`), creación/edición restringida al visitante que selló/completó el destino, y moderación lógica (`visible` / `oculta por moderación`) exclusiva de `administrador`.
- **Frontend (`/pasaporte`, `/credenciales`, `/validar-credencial`, `/resenas`):**
  - `/credenciales`: 4 KPIs, sugerencia automática del próximo día/horario abierto en `cuenta_con`, bloqueo preventivo de fechas pasadas y horarios cerrados `[RR-36]`, monto total fijo automático (`precioTotal × beneficiarios`) en experiencias promocionales, y código QR SVG en tiempo real.
  - `/validar-credencial`: escaneo/verificación tipo pase electrónico con código QR SVG, ficha médica/accesibilidad del visitante (sin exponer grupo sanguíneo ni teléfono), cancelación inline por restricción `[RR-36]` y tabla de historial con filtro por estado.
  - `/resenas`: calificación por estrellas, seguridad percibida, previsualización fotográfica de destinos elegibles y ocultamiento de columna de moderación para roles no moderadores.

### 6.5 Componentes UI Avanzados, Tablas e Identidad Visual (`feature/18-componentes-ui-y-pulido-ux`)
- **Entregable #18 y `[D-36]`:**
  - `DataTableComponent` (`TanStack Table`): paginado reactivo, selector de filas por página, ordenamiento dinámico multi-columna, buscador con debounce, estados vacíos/carga/error expresivos y tarjetas responsivas en móvil.
  - `FilterBarComponent`: barra multinivel con chips removibles de filtros activos, botón `Limpiar todo` y colapsado responsivo móvil (`Filtros (n)`).
  - `ToastService` / `ToastContainerComponent`: notificaciones globales accesibles.
  - `CodigoQrSvgComponent`: generador SVG determinístico local para pases digitales sin dependencias externas.
  - **Paleta rápida global `Ctrl K`** en `ShellComponent` (navegación instantánea por módulos y búsqueda bajo demanda en `/api/hitos` y `/api/rutas`).
  - Rediseño integral **Azul Orinoco + Oro** (`tokens.css`, `styles.css`, sidebar institucional oscuro en `ShellComponent`, página de presentación e inicio `/` con recomendaciones reales en vivo, y **5 fotografías editoriales locales** en `public/images/patrimonio/`).

---

## 7. Reportes Desarrollados y Mecanismo de Generación (`REP-01`, `REP-02`, `REP-03`)

De acuerdo con las decisiones **`D-23`** y **`D-30`**, el equipo adoptó **reportes web nativos integrados en Angular** alimentados por endpoints REST agregados de solo lectura en `ReportesModule` (`/api/reportes`), con **exportación directa a PDF** estandarizada mediante la infraestructura compartida `PdfExportService` (`rutas-venezuela-frontend/src/app/core/services/pdf-export.service.ts`), implementada con **`jspdf 4.2.1` + `jspdf-autotable 5.0.9`** cargados de forma dinámica (*lazy import*) para mantener ligero el bundle inicial.

### Reportes implementados por Gabriel Bracho (`feature/14-reportes-pasaporte-y-rutas`)

| ID | Nombre del reporte | Endpoint Backend (`ReportesController`) | Ruta Frontend | Roles autorizados | Contenido y salidas clave |
| --- | --- | --- | --- | --- | --- |
| **`REP-01`** | **Expediente Consolidado del Visitante** | `GET /api/reportes/expediente-visitante` | `/reportes/expediente` | `visitante` (propio), `administrador` (cualquier visitante) | Ficha personal y de emergencia, accesibilidad, rango actual, insignias obtenidas y pendientes, bitácora de sellos 3D validados con coordenadas y avance por ruta; exportable a PDF institucional multi-sección. |
| **`REP-02`** | **Cobertura y Auditoría de Rutas Turísticas** | `GET /api/reportes/cobertura-rutas` | `/reportes/cobertura-rutas` | `visitante`, `guia`, `ente_publico`, `administrador` | Filtros por región, dificultad y tipo de ruta; cálculo de porcentaje de cobertura de hitos sellados, listado de hitos faltantes, recorridos completados e incidencias activas vinculadas; exportable a PDF. |
| **`REP-03`** | **Catálogo Geográfico 3D y Afluencia Turística** | `GET /api/reportes/afluencia-hitos` | `/reportes/afluencia` | `administrador`, `ente_publico` (acotado por competencia `D-20`) | Indicadores de ubicación tridimensional (`lat`, `lon`, `elevación`, `altura`), conteo de sellos válidos, calificación promedio en reseñas, credenciales canjeadas y totales agregados; exportable a PDF. |

---

## 8. Registro de Acuerdos, Aclaratorias y Decisiones Técnicas

En cumplimiento de la nota final del enunciado (pág. 9), toda aclaratoria y decisión de arquitectura vinculada a los módulos de Gabriel quedó formalizada en `docs/decisiones.md`:

| ID | Decisión aprobada | Motivo y beneficio |
| --- | --- | --- |
| **`D-01`–`D-03`, `D-08`–`D-09`** | Stack unificado NestJS + TypeORM + PostgreSQL, Angular + Tailwind CSS + TanStack Table (paginado, orden y búsqueda en servidor). | Unificación total del equipo, cumplimiento estricto de tablas del enunciado y control completo del diseño. |
| **`D-12`** | Separar la seguridad lógica de cada integrante en `sql/<autor>_seguridad.sql` (`gabriel_bracho_seguridad.sql`). | Mantiene trazable la autoría individual sobre roles y privilegios en la cadena de despliegue. |
| **`D-16`** | Paleta A *"Azul Orinoco + Oro"* (`#14365D` / `#F2B705`, `Inter` + `JetBrains Mono`) y contraste WCAG AA. | Cohesión visual y accesibilidad en toda la plataforma. |
| **`D-20`** | Filtro de competencia territorial del `ente_publico` evaluado estrictamente por los municipios en `competencia`. | Consistencia exacta entre modelo de datos, seguridad en API y reportes `REP-03`. |
| **`D-21`–`D-22`** | Autenticación por clave natural de actor (`X-Usuario-Id` + `X-Rol`) con claves en BD y seguridad lógica activa con `rv_*`. | Simplifica la demostración multi-rol conservando control estricto en API y PostgreSQL. |
| **`D-23`, `D-30`** | Reportes nativos en Angular + exportación PDF compartida vía `jspdf` + `jspdf-autotable` (`PdfExportService`). | Elimina servidores de reportes externos y garantiza PDF uniformes para los 9 reportes del equipo. |
| **`D-25`** | Sincronización de `paso.validado`, normalización `.trim().toLowerCase()` en categorías, derivación de día especial y pestaña *Ubicaciones 3D*. | Habilita auditoría antifraude y CRUD completo de `[REQ-02]`/`[REQ-03]` sin alterar el ER. |
| **`D-26`** | Inclusión de `/registro` con apertura automática de pasaporte (`[RR-62]`) y blindaje `SECURITY DEFINER` + privilegios por columna. | Completa el ciclo de entrada del turista protegiendo tablas de gamificación en PostgreSQL. |
| **`D-27`** | Compactación de `conforma` respetando `usa.orden_parada` al editar hitos de rutas y cálculo dinámico de ETA con incidencias. | Preserva paradas de transporte existentes cumpliendo `[RR-17]`/`[RR-19]` sin persistir ETAs estáticos. |
| **`D-28`** | Resolución de `id_perfil` desde `guia`/`comercio` en canje de credenciales (`POST /api/credenciales/:codigo/canjear`) y moderación exclusiva de `administrador`. | Paridad 1:1 con `sql/gabriel_bracho_seguridad.sql` y las FKs de `credencial_digital`. |
| **`D-36`** | Entregable #18: componentes UI avanzados sin librerías externas, renovación visual editorial, cierre UX de `feature/12`, reglas en emisión de credenciales, fotografías curadas locales e historial completo en punto de control. | Cumple el entregable de componentes avanzados sin riesgo sobre la base de datos desplegada. |

---

## 9. Evidencia de Calidad, Pruebas y Trazabilidad Gitflow

### 9.1 Verificación técnica ejecutada

| Capa | Herramienta / Script | Cobertura y resultado |
| --- | --- | --- |
| **BD — Triggers y SP PL/pgSQL** | `sql/pruebas_gabriel_bracho_triggers.sql` | **44 casos** (`PASA`/`FALLA`) en transacciones con `ROLLBACK` cubriendo `[RR-05]`, `[RR-06]`, `[RR-15]`, `[RR-17]`, `[RR-18]`, `[RR-19]`, `[RR-32]`, `[RR-34]`–`[RR-37]`, `[RR-47]`, `[RR-51]`, `[RR-62]`, `[RR-63]`, `[RR-64]`, `[RR-67]` y los 3 `sp_*`. |
| **BD — Seguridad Lógica** | `sql/pruebas_gabriel_bracho_seguridad.sql` | **32 casos** (`S01`–`S32`) con `SET ROLE` validando acceso por rol, bloqueo de columnas médicas/sensibles, inmutabilidad, permisos en `sp_*` y `SECURITY DEFINER`. |
| **Backend (NestJS)** | `npm run lint` (`oxlint`), `npm run build` (`tsc`), `npm run test` (`vitest`) | **0 errores / 0 advertencias** en lint y build; **44 archivos / 256 tests** en verde en el proyecto unificado (incluyendo suites dedicadas para `hitos`, `ubicaciones`, `visitantes`, `pasaporte`, `rutas`, `credenciales`, `resenas` y `reportes`). |
| **Frontend (Angular)** | `npm run lint` (`ng lint`), `npm run build` (`ng build`), `npm run test` (`vitest`) | **All files pass linting**, build de producción sin errores, y **47 archivos / 114 tests** en verde en el proyecto unificado (incluyendo componentes UI avanzados, páginas de detalle y reportes). |

### 9.2 Trazabilidad de especificaciones y ramas Gitflow (conservadas)

| Spec | Rama Gitflow (local y `origin`) | Alcance cubierto |
| --- | --- | --- |
| `docs/specs/03-hitos-patrimoniales.md` | `feature/03-hitos-patrimoniales` | Hitos patrimoniales, categorías, horarios, co-ubicación y Ubicaciones 3D (`REQ-02`, `REQ-03`). |
| `docs/specs/05-visitantes-y-pasaporte.md` | `feature/05-visitantes-y-pasaporte` | Registro, perfil/accesibilidad, Pasaporte Digital, rangos e insignias (`REQ-22`, `VA-01`, `REQ-31`). |
| `docs/specs/08-rutas-turisticas.md` | `feature/08-rutas-turisticas` | Rutas fijas/dinámicas, secuencia `conforma ∪ usa`, favoritas, cobertura y ETA (`REQ-08`, `REQ-09`, `REQ-26`, `REQ-27`, `REQ-30`). |
| `docs/specs/12-recorridos-credenciales-y-resenas.md` | `feature/12-recorridos-credenciales-y-resenas` | Sellos presenciales, recorridos, credenciales QR, validación/canje y reseñas (`REQ-16`, `REQ-17`, `REQ-20`, `REQ-21`, `REQ-29`). |
| `docs/specs/14-reportes-pasaporte-y-rutas.md` | `feature/14-reportes-pasaporte-y-rutas` | Base PDF (`PdfExportService`) y reportes `REP-01`, `REP-02`, `REP-03`. |
| *(SQL triggers + seguridad)* | `feature/gabriel-seguridad-pruebas` | Endurecimiento PL/pgSQL, roles `rv_*`, revocación `anon`/`authenticated` y 64 pruebas SQL automatizadas. |
| `docs/specs/18-componentes-ui-y-pulido-ux.md` | `feature/18-componentes-ui-y-pulido-ux` | Entregable #18 (UI avanzada, rediseño Azul Orinoco + Oro, galería fotográfica y pulido UX). |
| *(Procedimientos SQL + doc)* | `feature/gabriel-procedimientos-sql` | 3 procedimientos almacenados (`sp_*`), privilegios `ON PROCEDURE`, 12 pruebas SQL adicionales y documento formal de Segunda Entrega. |
