# Segunda Entrega - RutasVenezuela (Gabriel Bracho)

- **Proyecto:** Plataforma de Rutas Turísticas y Culturales de Venezuela (RutasVenezuela)
- **Universidad:** Universidad Católica Andrés Bello (UCAB), Sistemas de Bases de Datos, Grupo 6
- **Entrega:** Segunda Entrega (Base de Datos OLTP y Aplicación Web)
- **Integrante:** Gabriel Bracho
- **Rama de integración:** `develop` (con 8 ramas `feature/*` propias conservadas)

---

## Resumen de mi aporte

En este informe resumo el trabajo que desarrollé para la Segunda Entrega de RutasVenezuela, cubriendo el diseño e implementación de mis tablas en PostgreSQL, las reglas de negocio en PL/pgSQL, la seguridad por roles y los módulos correspondientes del backend en NestJS y el frontend en Angular.

| Área | Trabajo realizado (Gabriel Bracho) |
| --- | --- |
| **Modelo relacional y DDL** | 16 tablas, 16 secuencias, 20 claves `UNIQUE`, 26 restricciones `CHECK` y 28 claves foráneas en `sql/gabriel_bracho.sql` (integradas también en `create.sql`, `alter.sql` y `drop.sql`). |
| **Datos iniciales de prueba** | 461 filas iniciales cargadas en `sql/insert.sql` para mis 16 tablas, con escenarios y lugares reales de Venezuela. |
| **PL/pgSQL (integridad)** | 14 funciones, 17 triggers (`CONSTRAINT DEFERRABLE` y `BEFORE`/`AFTER`, varios con `SECURITY DEFINER`) y 3 procedimientos almacenados (`sp_auditar_sello_paso`, `sp_canjear_credencial_digital`, `sp_cerrar_recorrido_ruta`). |
| **Seguridad lógica en BD** | 6 roles de grupo (`rv_*`) con revocación previa a `PUBLIC`, `anon` y `authenticated`, permisos por tabla y columna, y control de ejecución sobre secuencias, funciones y procedimientos. |
| **Backend REST (NestJS)** | 64 endpoints distribuidos en 8 controladores (`hitos`: 9, `ubicaciones`: 5, `visitantes`: 8, `pasaporte`: 18, `rutas`: 9, `credenciales`: 7, `resenas`: 5, `reportes`: 3). |
| **Frontend Web (Angular)** | 14 páginas propias (15 rutas funcionales) más `/registro` (`D-26`), pulido visual y responsivo de `DataTableComponent`, componentes compartidos (`FilterBarComponent`, `ToastService`, `ToastContainerComponent`, `CodigoQrSvgComponent`), paleta `Ctrl K`, renovación visual Azul Orinoco + Oro en `ShellComponent`, `/login`, `/registro` e `/inicio` (con 5 fotos locales), y exportación a PDF con `PdfExportService`. |
| **Reportes y PDF** | 3 reportes propios en pantalla y descargables en PDF: `REP-01` (Expediente del Visitante), `REP-02` (Cobertura de Rutas) y `REP-03` (Catálogo 3D y Afluencia). |
| **Pruebas** | 44 casos SQL para triggers y procedimientos, 32 casos SQL de seguridad, 15 archivos / 66 tests unitarios propios en Backend (suite completa: 47 / 278) y 21 archivos / 41 tests propios en Frontend (suite completa: 51 / 120), junto con `lint` y `build` sin errores. |

---

## 1. Herramientas y arquitectura usada

Todos los módulos a mi cargo corren sobre el stack acordado por el equipo en `docs/decisiones.md`:

| Capa | Tecnología y versión | Uso en mis módulos |
| --- | --- | --- |
| **Base de datos (OLTP)** | PostgreSQL 17 / Supabase (y Docker local con `rutas-venezuela-backend/docker-compose.yml`) | Tablas, secuencias, constraints, funciones, triggers, procedimientos almacenados y permisos por rol (`rv_*`). |
| **Backend API** | NestJS `12.6.3`, TypeORM `1.1.3`, `pg 8.23.1`, `class-validator 0.15.1` (ESM) | Controladores REST, validación de DTOs, guards (`AuthBasicaGuard`, `RolesGuard`), manejo de errores PostgreSQL (`DatabaseExceptionFilter`) y consultas parametrizadas. |
| **Frontend Web** | Angular `22.3.0`, TanStack Table (`@tanstack/angular-table 9.3.2`), Tailwind CSS 4 | Pantallas standalone con signals, tablas paginadas/ordenadas/filtradas en servidor y paleta Azul Orinoco + Oro (`D-16`). |
| **Reportes PDF** | `jspdf 4.2.1` + `jspdf-autotable 5.0.9` (`D-23`, `D-30`) | Generación directa de PDF desde el navegador con carga diferida en `PdfExportService`. |
| **Pruebas y calidad** | Vitest, `oxlint` (BE), `angular-eslint` (FE) y scripts SQL con `ROLLBACK` | Revisión de sintaxis, compilación, pruebas unitarias y verificación transaccional de reglas en BD. |

En la práctica, cuando alguien inicia sesión en `/login` o se registra en `/registro`, el frontend envía `X-Usuario-Id` y `X-Rol` en las cabeceras HTTP mediante `auth-headers.interceptor.ts`. El backend valida la sesión y los roles en `AuthBasicaGuard` y `RolesGuard`, ejecuta las operaciones en PostgreSQL y deja que la base de datos haga cumplir los constraints y triggers. Si falla una regla `[RR-xx]`, `DatabaseExceptionFilter` traduce el error a una respuesta HTTP (`400`, `403`, `404` o `409`) para mostrarla en pantalla.

---

## 2. Ajustes hechos sobre el modelo ER

Al pasar del modelo lógico a PostgreSQL hice algunos ajustes puntuales sobre mis tablas para resolver detalles operativos sin romper `sql/insert.sql`:

1. **Columna `paso.validado` (`D-25`):** Agregué `validado BOOLEAN NOT NULL DEFAULT TRUE` en `sql/create.sql` y `sql/gabriel_bracho.sql`. Así, cuando un ente público detecta un sello irregular, puede marcarlo como `FALSE` sin borrar la fila (manteniendo la inmutabilidad de `REQ-20`), y el trigger recalcula el rango y las insignias del pasaporte.
2. **Horas puras con `TIME(0)` (`D-25`):** En las columnas de hora sin fecha (`ruta_turistica.hora_inicio`, `credencial_digital.hora_credencial` y `paso.hora_paso`) se usó `TIME(0)` en lugar de `TIMESTAMP`, lo que simplifica las comparaciones de horario y el formato `HH:mm`.
3. **Ubicaciones 3D con decimales estándar:** Siguiendo la restricción del enunciado (sin PostGIS ni tipos espaciales propios del gestor), `ubicacion_geografica` guarda `latitud NUMERIC(8,6)`, `longitud NUMERIC(9,6)`, `elevacion_sobre_nivel_mar NUMERIC(7,2)` y `altura_dentro_estructura NUMERIC(6,2)`. La clave única sobre las 4 columnas permite registrar varios hitos en una misma coordenada horizontal pero a distinta altura interna.
4. **Categorías y días especiales (`D-25`):** En lugar de sumar una tabla extra de categorías fuera del ER, se normaliza `hito_categoria.categoria` (`.trim().toLowerCase()`) desde el servicio, y en `cuenta_con` el día de la semana para fechas especiales se calcula en UTC a partir de `fecha`.
5. **Borrado lógico vs. borrado físico:** Se mantiene borrado lógico por cambio de estado en `hito` (`'cerrado permanentemente'`), `visitante` y `pasaporte_turistico` (`'inactivo'`), `ruta_turistica` (`'inactiva'`), `credencial_digital` (`'cancelado'`/`'vencido'`) y `evaluacion_experiencia` (`'oculta por moderación'`). El borrado físico se reserva para `ubicacion_geografica` sin dependencias (`REQ-03`), `ruta_favorita`, filas intermedias de `conforma` al editar una ruta y rangos/insignias sin logros asociados.

---

## 3. Scripts SQL y tablas a mi cargo

### 3.1 Archivos SQL

| Archivo SQL | Contenido |
| --- | --- |
| `sql/gabriel_bracho.sql` | Script modular con mis 16 secuencias, 16 tablas, 20 `UNIQUE`, 26 `CHECK`, `ALTER SEQUENCE ... OWNED BY` y 28 claves foráneas (Módulos 1, 3, 6, 8, 9 y VA-01). |
| `sql/create.sql`, `sql/alter.sql`, `sql/drop.sql` | Archivos unificados donde están integradas estas mismas 16 tablas, sus claves foráneas y su limpieza ordenada bajo comentarios `-- Autor: Gabriel Bracho`. |
| `sql/insert.sql` | Datos de prueba iniciales; 461 registros corresponden a la carga base de mis 16 tablas. |
| `sql/gabriel_bracho_triggers.sql` | 14 funciones PL/pgSQL, 17 triggers y 3 procedimientos almacenados (`CREATE PROCEDURE`). |
| `sql/gabriel_bracho_seguridad.sql` | Definición de roles `rv_*`, permisos mínimos por tabla/columna, secuencias, rutinas y revocación a `PUBLIC`, `anon` y `authenticated`. |
| `sql/pruebas_gabriel_bracho_triggers.sql` | 44 casos de prueba en transacciones con `ROLLBACK` para validar triggers y procedimientos. |
| `sql/pruebas_gabriel_bracho_seguridad.sql` | 32 casos de prueba (`S01`–`S32`) usando `SET ROLE` para comprobar permisos y bloqueos. |

### 3.2 Inventario de las 16 tablas y carga inicial

| Módulo | Tabla (`secuencia`) | Clave primaria y alternas (`UNIQUE`) | Restricciones `CHECK` y FKs | Filas en `insert.sql` |
| --- | --- | --- | --- | ---: |
| **Mód. 1** | `ubicacion_geografica` (`seq_ubicacion_geografica`) | PK `id_ubicacion_geografica`; UQ `(latitud, longitud, elevacion_sobre_nivel_mar, altura_dentro_estructura)` | `[RR-02]` Latitud `[-90, 90]`, longitud `[-180, 180]`, altura `>= 0` | 60 |
| **Mód. 1** | `hito` (`seq_hito`) | PK `id_hito`; UQ `(id_parroquia, nombre_hito)` | `[RR-04]` 4 estados válidos (`disponible`, `en restauración`, `clausurado temporalmente`, `cerrado permanentemente`) | 20 |
| **Mód. 1** | `hito_categoria` (`seq_hito_categoria`) | PK `id_hito_categoria`; UQ `(id_hito, categoria)` | FK a `hito` (`ON DELETE CASCADE`) | 38 |
| **Mód. 1** | `cuenta_con` (`seq_cuenta_con`) | PK `id_cuenta_con`; UQ `(id_hito, id_horario)` | `[RR-07]` `dia_especial = (fecha IS NOT NULL)` | 48 |
| **Mód. 9** | `visitante` (`seq_visitante`) | PK `id_visitante`; UQ `cedula_pasaporte`; UQ `id_perfil` (`[RR-53]`) | `[RR-54]` `estado_cuenta` activo/inactivo; `grupo_sanguineo` ABO/Rh válido | 20 |
| **Mód. 3** | `ruta_turistica` (`seq_ruta_turistica`) | PK `id_ruta_turistica`; UQ `(id_municipio, nombre_recorrido)` | `[RR-16]` Estado `activa`/`inactiva`, `duracion > 0`; `[RR-18]` `recorridos_realizados >= 0` | 20 |
| **Mód. 3** | `conforma` (`seq_conforma`) | PK `id_conforma`; UQ `(id_ruta_turistica, id_hito)`; UQ `(id_ruta_turistica, orden)` | `[RR-19]` `orden >= 1` sin posiciones repetidas | 44 |
| **Mód. 6** | `credencial_digital` (`seq_credencial_digital`) | PK `id_credencial_digital`; UQ `codigo_credencial` | `[RR-31]` XOR hito/experiencia (`num_nonnulls = 1`); `[RR-33]` estado, `beneficiarios >= 1`, `monto >= 0`; `[RR-34]` validador y fecha canje; `[RR-36]` fecha canje = fecha credencial | 20 |
| **Mód. 8** | `recorrido` (`seq_recorrido`) | PK `id_recorrido`; UQ `(id_visitante, id_ruta_turistica)` | `[RR-46]` `completado = (fecha_completado IS NOT NULL)` | 27 |
| **Mód. 8** | `paso` (`seq_paso`) | PK `id_paso`; UQ `(id_visitante, id_hito)` | Sello único por visitante e hito y columna `validado` | 42 |
| **Mód. 8** | `evaluacion_experiencia` (`seq_evaluacion_experiencia`) | PK `id_evaluacion_experiencia`; UQ `codigo_resenia` | `[RR-49]` XOR hito/ruta (`num_nonnulls = 1`); `[RR-50]` calificación y seguridad `[1..5]`, estado `visible`/`oculta por moderación` | 20 |
| **VA-01** | `rango_explorador` (`seq_rango_explorador`) | PK `id_rango_explorador`; UQ `nombre_rango`; UQ `sellos_minimos` (`[RR-61]`) | `[RR-61]` `sellos_minimos >= 0` | 5 |
| **VA-01** | `pasaporte_turistico` (`seq_pasaporte_turistico`) | PK `id_pasaporte_turistico`; UQ `codigo_pasaporte`; UQ `id_visitante` (`[RR-62]`) | `[RR-63]` `estado_pasaporte` activo/inactivo | 20 |
| **VA-01** | `insignia_turistica` (`seq_insignia_turistica`) | PK `id_insignia_turistica`; UQ `titulo_insignia` | `[RR-66]` Regla excluyente por `'categoría'` o por `'ruta'` | 20 |
| **VA-01** | `logro` (`seq_logro`) | PK `id_logro`; UQ `(id_pasaporte_turistico, id_insignia_turistica)` | FKs a `pasaporte_turistico` e `insignia_turistica` | 34 |
| **VA-01** | `ruta_favorita` (`seq_ruta_favorita`) | PK `id_ruta_favorita`; UQ `(id_visitante, id_ruta_turistica)` | FK a `ruta_turistica` (`ON DELETE CASCADE`) | 23 |
| **Total** | **16 tablas · 16 secuencias** | **20 claves `UNIQUE`** | **26 `CHECK` · 28 claves foráneas** | **461** |

### 3.3 Datos de prueba cargados

Las 461 filas iniciales cubren hitos y rutas reales en Distrito Capital, Miranda, Mérida, Falcón, Zulia, Bolívar, Nueva Esparta, Sucre, Lara y Trujillo (como el Panteón Nacional, Plaza Bolívar de Caracas, Casa Natal del Libertador, Teleférico Warairarepano, Castillo San Carlos de Borromeo o los Médanos de Coro). Incluyen casos de hitos co-ubicados verticalmente, hitos gratuitos frente a hitos con entrada paga y horarios especiales, rutas fijas y dinámicas con secuencia combinada de paradas (`usa`) e hitos (`conforma`), 20 visitantes con datos médicos y de accesibilidad, rangos progresivos desde 0 sellos, insignias, logros, credenciales en sus cuatro estados y reseñas.

---

## 4. Funciones, triggers y procedimientos almacenados (PL/pgSQL)

Las reglas `[RR-xx]` que cruzan varias filas o tablas están implementadas directamente en PostgreSQL dentro de `sql/gabriel_bracho_triggers.sql`.

### 4.1 Funciones y triggers

| # | Función PL/pgSQL | Trigger(s) y tabla(s) | Tipo / Modo | Regla implementada |
| --- | --- | --- | --- | --- |
| 1 | `fn_validar_hito_horario_obligatorio()` | `trg_hito_horario_obligatorio` (`hito`), `trg_cuenta_con_horario_obligatorio` (`cuenta_con`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-05]`:** Todo hito con `libre_acceso = FALSE` debe quedar con al menos un horario en `cuenta_con` al cerrar la transacción. |
| 2 | `fn_validar_hito_categoria_obligatoria()` | `trg_hito_categoria_obligatoria` (`hito`), `trg_hito_categoria_minimo` (`hito_categoria`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-06]`:** Todo hito debe tener al menos una categoría en `hito_categoria`. |
| 3 | `fn_validar_ruta_composicion_minima()` | `trg_ruta_composicion_minima` (`ruta_turistica`), `trg_conforma_composicion_minima` (`conforma`), `trg_se_despliega_composicion_minima` (`se_despliega`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-15]`:** Cada ruta debe incluir al menos 2 hitos en `conforma` y 1 vía en `se_despliega`. |
| 4 | `fn_validar_conforma_orden_consecutivo()` | `trg_conforma_orden_consecutivo` (`conforma`) | `AFTER` `CONSTRAINT DEFERRABLE INITIALLY DEFERRED` | **`[RR-17]` / `[RR-19]`:** Valida que `conforma` y `usa` formen una secuencia continua `1..N` sin saltos ni posiciones repetidas. |
| 5 | `fn_validar_ruta_creador_visitante()` | `trg_validar_ruta_creador_visitante` (`ruta_turistica`) | `BEFORE INSERT OR UPDATE` | Impide que el rol `rv_visitante` cree o modifique rutas fijas (`id_visitante_creador IS NULL`). |
| 6 | `fn_validar_credencial_digital()` | `trg_validar_credencial_digital` (`credencial_digital`) | `BEFORE INSERT OR UPDATE` (`SECURITY DEFINER`) | **`[RR-32]`** (hito pagado), **`[RR-37]`** (cupo y fechas de experiencia), **`[RR-35]`** (guía o comercio autorizado) y **`[RR-36]`** (hora de canje dentro del horario del hito). |
| 7 | `fn_validar_recorrido_completado()` | `trg_validar_recorrido_completado` (`recorrido`) | `BEFORE INSERT OR UPDATE` | **`[RR-47]`:** Para completar una ruta, el visitante debe tener un sello válido (`validado = TRUE`, `fecha_paso <= fecha_completado`) en cada hito de `conforma`. |
| 8 | `fn_actualizar_recorridos_realizados()` | `trg_actualizar_recorridos_realizados` (`recorrido`) | `AFTER INSERT OR UPDATE OR DELETE` (`SECURITY DEFINER`) | **`[RR-18]`:** Mantiene actualizado el contador `ruta_turistica.recorridos_realizados`. |
| 9 | `fn_validar_evaluacion_experiencia()` | `trg_validar_evaluacion_experiencia` (`evaluacion_experiencia`) | `BEFORE INSERT OR UPDATE` | **`[RR-51]`:** Solo permite reseñar rutas completadas o hitos con sello válido, una sola vez por destino. |
| 10 | `fn_recalcular_pasaporte_visitante(NUMERIC)` | Llamada por triggers y administración | `FUNCTION` (`SECURITY DEFINER`) | **`[RR-64]` y `[RR-67]`:** Cuenta sellos válidos, actualiza el `rango_explorador`, otorga insignias cumplidas y revoca logros si se invalida un sello. |
| 11 | `fn_gestionar_pasaporte_visitante()` | `trg_gestionar_pasaporte_visitante` (`visitante`) | `AFTER INSERT OR UPDATE OF estado_cuenta` (`SECURITY DEFINER`) | **`[RR-62]` y `[RR-63]`:** Crea automáticamente el `pasaporte_turistico` (`RV-P-xxxxxx`) al registrar un visitante y sincroniza su estado. |
| 12 | `fn_validar_estado_pasaporte()` | `trg_validar_estado_pasaporte` (`pasaporte_turistico`) | `BEFORE INSERT OR UPDATE` | **`[RR-63]`:** Evita que `estado_pasaporte` difiera de `visitante.estado_cuenta`. |
| 13 | `fn_trg_paso_actualizar_pasaporte()` | `trg_paso_actualizar_pasaporte` (`paso`) | `AFTER INSERT OR UPDATE OR DELETE` (`SECURITY DEFINER`) | Llama a `fn_recalcular_pasaporte_visitante()` cuando cambia un sello en `paso`. |
| 14 | `fn_trg_recorrido_actualizar_pasaporte()` | `trg_recorrido_actualizar_pasaporte` (`recorrido`) | `AFTER INSERT OR UPDATE OR DELETE` (`SECURITY DEFINER`) | Llama a `fn_recalcular_pasaporte_visitante()` cuando cambia un recorrido completado. |

### 4.2 Procedimientos almacenados (`CREATE PROCEDURE`)

| # | Procedimiento (`CALL sp_*`) | Parámetros | Roles autorizados | Qué hace |
| --- | --- | --- | --- | --- |
| 1 | `sp_auditar_sello_paso` | `p_id_paso NUMERIC(10,0)`, `p_validado BOOLEAN` | `rv_administrador`, `rv_ente_publico`, `rv_app` | **`[REQ-20]` / `[VA-01]`:** Verifica que el sello exista en `paso` y actualiza `validado`, disparando el recálculo de rango y logros del pasaporte (`[RR-64]`, `[RR-67]`). |
| 2 | `sp_canjear_credencial_digital` | `p_codigo_credencial VARCHAR(20)`, `p_id_perfil_valida NUMERIC(10,0)`, `p_fecha_hora_canje TIMESTAMP` | `rv_administrador`, `rv_guia`, `rv_comercio`, `rv_app` | **`[REQ-17]` / `[RR-34]`–`[RR-37]`:** Bloquea la fila con `FOR UPDATE`, comprueba que esté en `'emitido'` y registra el canje activando los `CHECK` y `trg_validar_credencial_digital`. |
| 3 | `sp_cerrar_recorrido_ruta` | `p_id_visitante NUMERIC(10,0)`, `p_id_ruta_turistica NUMERIC(10,0)`, `p_fecha_completado TIMESTAMP` | `rv_administrador`, `rv_visitante`, `rv_app` | **`[REQ-20]` / `[RR-46]`–`[RR-47]` / `[RR-18]`:** Marca como completado o inserta el `recorrido`, impide cerrar dos veces y dispara la verificación de sellos, el contador de la ruta e insignias (`[RR-67]`). |

### 4.3 Detalles de implementación y pruebas

Para poder insertar una entidad padre junto con sus tablas mínimas obligatorias en la misma transacción (por ejemplo un `hito` con su categoría y horario, o una `ruta_turistica` con sus hitos y vía), usé `CONSTRAINT TRIGGER DEFERRABLE INITIALLY DEFERRED`, que evalúa la cardinalidad al llegar al `COMMIT`. Por otro lado, las funciones que actualizan tablas bloqueadas al turista (`pasaporte_turistico`, `logro` o `ruta_turistica.recorridos_realizados`) usan `SECURITY DEFINER` con `SET search_path = public, pg_temp`, de modo que `rv_visitante` o `rv_guia` nunca necesitan permisos DML directos sobre esas tablas.

Todo el bloque está cubierto por 44 casos en `sql/pruebas_gabriel_bracho_triggers.sql` (`PASA` y `FALLA`), ejecutados en transacciones con `SET CONSTRAINTS ALL IMMEDIATE` y `ROLLBACK`.

---

## 5. Seguridad lógica en PostgreSQL

En `sql/gabriel_bracho_seguridad.sql` definí los permisos bajo el principio de mínimo privilegio, revocando primero cualquier permiso heredado de `PUBLIC` y de los roles `anon` y `authenticated` de Supabase, y evitando conceder `TRUNCATE`, `REFERENCES` o `TRIGGER` a los roles de la aplicación.

### 5.1 Roles y privilegios asignados

| Rol de grupo (`NOLOGIN`) | Lectura (`SELECT`) | Escritura (`INSERT` / `UPDATE` / `DELETE`) | Secuencias (`USAGE`) y Rutinas (`EXECUTE`) |
| --- | --- | --- | --- |
| **`rv_administrador`** | Todas las 16 tablas | `INSERT`, `UPDATE`, `DELETE` en las 16 tablas | `USAGE` en las 16 secuencias; `EXECUTE` en `fn_recalcular_pasaporte_visitante`, `sp_auditar_sello_paso`, `sp_canjear_credencial_digital` y `sp_cerrar_recorrido_ruta` |
| **`rv_app`** | Todas las 16 tablas (rol de servicio de la API) | `INSERT`, `UPDATE`, `DELETE` en las 16 tablas | `USAGE` en las 16 secuencias; `EXECUTE` en `fn_recalcular_pasaporte_visitante`, `sp_auditar_sello_paso`, `sp_canjear_credencial_digital` y `sp_cerrar_recorrido_ruta` |
| **`rv_ente_publico`** | Catálogos y datos completos de `visitante` | **Solo `UPDATE` por columna:** `hito(estado_operativo)` y `paso(validado)` para auditoría antifraude (sin `INSERT` ni `DELETE`) | Sin acceso a secuencias; `EXECUTE` en `sp_auditar_sello_paso` |
| **`rv_visitante`** | Catálogos públicos, su ficha y tablas operativas | `INSERT` en `visitante`, `ruta_turistica` (solo dinámicas), `conforma`, `credencial_digital`, `recorrido`, `evaluacion_experiencia`, `paso` (inmutable) y `ruta_favorita`.<br>**`UPDATE` por columna:** `visitante(telefono_emergencia, idioma_nativo, pais_origen, especificaciones_accesibilidad, estado_cuenta)`, `credencial_digital(estado_pase)`, `evaluacion_experiencia(calificacion, indice_seguridad, opinion)`.<br>**`DELETE` físico** solo en `conforma` y `ruta_favorita`. Sin permisos DML en `pasaporte_turistico`, `logro`, `rango_explorador` ni `insignia_turistica`. | `USAGE` solo en las 8 secuencias donde inserta; `EXECUTE` en `sp_cerrar_recorrido_ruta` |
| **`rv_guia`** | Catálogos y **lectura por columna en `visitante`** (sin `grupo_sanguineo` ni `telefono_emergencia`) | **Solo `UPDATE` por columna:** `credencial_digital(estado_pase, id_perfil_valida, fecha_hora_canje)` para validar o cancelar pases en punto de control (`REQ-17`) | Sin acceso a secuencias; `EXECUTE` en `sp_canjear_credencial_digital` |
| **`rv_comercio`** | Catálogos y **lectura por columna en `visitante`** (sin `grupo_sanguineo` ni `telefono_emergencia`) | **Solo `UPDATE` por columna:** `credencial_digital(estado_pase, id_perfil_valida, fecha_hora_canje)` en punto de control | Sin acceso a secuencias; `EXECUTE` en `sp_canjear_credencial_digital` |

### 5.2 Validación de permisos

`sql/pruebas_gabriel_bracho_seguridad.sql` verifica 32 casos (`S01`–`S32`) cambiando de rol con `SET ROLE`: confirma que guías y comercios no pueden leer datos médicos de `visitante`, que un ente público no puede alterar `hito.nombre_hito` ni `paso.fecha_paso`, que un visitante no puede modificar `paso` ni otorgarse logros manualmente, y que `EXECUTE` sobre `sp_*` y `fn_recalcular_pasaporte_visitante` responde según cada rol. En la API, los controladores NestJS refuerzan estas reglas validando propiedad de recursos (rutas dinámicas, credenciales y reseñas propias) y competencia territorial (`D-20`).

---

## 6. Módulos desarrollados en la aplicación web

Cada módulo se trabajó siguiendo la especificación previa en `docs/specs/` (SDD), con listados paginados, ordenables y filtrables desde el servidor.

### 6.1 Hitos patrimoniales y ubicaciones 3D (`feature/03-hitos-patrimoniales`)

Cubre `REQ-02`, `REQ-03`, `M-06`, `D-18`, `D-20` y `D-25`. En `src/modules/hitos/` implementé 14 endpoints (9 en `HitosController` y 5 en `UbicacionesController`) para listar hitos con filtros en cascada (`estado` -> `municipio` -> `parroquia`), categoría, estado operativo, libre acceso y `competencia=mia`, crear y editar hitos con sus coordenadas 3D, detectar hitos co-ubicados en el mismo punto a distinta altura, cambiar el estado operativo (respetando la cancelación de actividades `[RR-12]`) y gestionar el catálogo de ubicaciones 3D (consultando usos cruzados antes de permitir el borrado físico). En Angular (`/hitos`, `/hitos/nuevo`, `/hitos/:id`, `/hitos/:id/editar`) incluí las pestañas de catálogo y ubicaciones 3D, cambio entre vista de tabla y galería con fotos, y ficha de detalle con acceso a cronogramas (`M-08`).

### 6.2 Visitantes, accesibilidad y Pasaporte Turístico Digital (`feature/05-visitantes-y-pasaporte`)

Cubre `REQ-22`, `VA-01`, `REQ-31`, `M-07` y `D-26`. En `VisitantesController` (8 endpoints) se maneja el auto-registro público (`/registro`, que crea `perfil` + `visitante` en transacción y activa la apertura automática del pasaporte `[RR-62]`), la edición del perfil y accesibilidad del propio turista (`/perfil`) y la administración de visitantes (`/visitantes`). En `PasaporteController` (18 endpoints sumando `05` y `12`) se calcula el rango actual, los sellos faltantes para el próximo rango, el progreso de insignias, sugerencias del próximo hito y el CRUD administrativo de rangos e insignias (`[RR-66]`). En el frontend (`/pasaporte`) la pantalla muestra la libreta digital (`M-07`), barra de avance, tarjetas de insignias y la bitácora en vista de tabla o timbres.

### 6.3 Rutas turísticas y cálculo de ETA (`feature/08-rutas-turisticas`)

Cubre `REQ-08`, `REQ-09`, `REQ-26`, `REQ-27`, `REQ-30` y `D-27`. En `RutasController` (9 endpoints) implementé el listado con filtros por región, categoría, dificultad, tipo (fija/dinámica), favoritas y rutas asignadas a un guía (`sirve`), la gestión de favoritas (`REQ-27`), la cobertura por ruta y presencia inversa por hito (`GET /api/rutas/por-hito/:idHito`). Al editar hitos de una ruta que ya tiene paradas en `usa`, el servicio conserva las posiciones de `usa.orden_parada` y reacomoda los hitos en los huecos consecutivos `1..N` para cumplir `[RR-17]`/`[RR-19]` sin pisar paradas. Además calcula el ETA considerando hora de salida, modo de transporte, frecuencias de paradas e incidencias activas. En Angular (`/rutas`, `/rutas/:id`) armé el constructor de rutas fijas/dinámicas (con selección de vías `se_despliega`), la línea de tiempo combinada `conforma U usa` y el simulador de ETA.

### 6.4 Recorridos, credenciales digitales y reseñas (`feature/12-recorridos-credenciales-y-resenas`)

Cubre `REQ-16`, `REQ-17`, `REQ-20`, `REQ-21`, `REQ-29`, `D-28` y `RR-36` ampliando `PasaporteModule` y agregando `CredencialesModule` (7 endpoints) y `ResenasModule` (5 endpoints):
- **Sellos y recorridos:** estampado presencial en `paso`, invalidación antifraude por `ente_publico`/`administrador` y cierre oficial de recorrido validado por `[RR-47]`.
- **Credenciales digitales (`/credenciales`, `/validar-credencial`):** emisión para hitos pagos o experiencias vigentes (`[RR-31]`), verificación de horarios y promociones, canje atómico resolviendo el `id_perfil` del guía o comercio antes de actualizar (`D-28`), cancelación cuando la fecha/horario impide validar (`[RR-36]`) y consulta del historial completo en punto de control. En `/credenciales` se sugiere automáticamente el próximo horario abierto en `cuenta_con`, se bloquean fechas pasadas/cerradas y se calcula el monto fijo (`precioTotal x beneficiarios`) en experiencias.
- **Reseñas (`/resenas`):** listado de destinos elegibles (`[RR-51]`), publicación/edición del visitante sobre hitos sellados o rutas completadas y moderación lógica (`visible` / `oculta por moderación`) exclusiva para `administrador`.

### 6.5 Mejoras de interfaz y componentes compartidos (`feature/18-componentes-ui-y-pulido-ux`)

Como parte del entregable #18 (`D-36`), desarrollé e integré mejoras visuales y componentes reutilizables en Angular sin librerías externas adicionales:
- `FilterBarComponent` (filtros por niveles con chips removibles y colapsado móvil), `ToastService` / `ToastContainerComponent` y `CodigoQrSvgComponent` (QR SVG generado localmente).
- Pulido visual y responsivo de `DataTableComponent` (`TanStack Table`), ajuste de estados vacíos/carga/error y adaptación a tarjetas en móvil.
- Paleta rápida global `Ctrl K` y renovación visual del `ShellComponent` bajo la Paleta A Azul Orinoco + Oro (`tokens.css`, `styles.css`).
- Renovación visual de `/login`, `/registro` e `/inicio` (`InicioPageComponent` con recomendaciones reales desde el API) junto con 5 fotografías locales en `public/images/patrimonio/` (`patrimonio-imagen.util.ts`).

---

## 7. Reportes y exportación a PDF

Siguiendo las decisiones `D-23` y `D-30`, desarrollé mis tres reportes como pantallas nativas en Angular alimentadas por endpoints agregados de solo lectura en `ReportesController` (`/api/reportes`), junto con el servicio compartido `PdfExportService` (`rutas-venezuela-frontend/src/app/core/services/pdf-export.service.ts`), que importa de forma diferida `jspdf 4.2.1` y `jspdf-autotable 5.0.9` para generar la descarga directa del archivo `.pdf`.

| ID | Nombre del reporte | Endpoint Backend (`ReportesController`) | Ruta Frontend | Roles autorizados | Contenido principal |
| --- | --- | --- | --- | --- | --- |
| **`REP-01`** | Expediente del Visitante | `GET /api/reportes/expediente-visitante` | `/reportes/expediente` | `visitante` (propio), `administrador` | Ficha personal y de emergencia, accesibilidad, rango actual, insignias logradas/pendientes, bitácora 3D y avance por ruta; exportable a PDF. |
| **`REP-02`** | Cobertura y Auditoría de Rutas | `GET /api/reportes/cobertura-rutas` | `/reportes/cobertura-rutas` | `visitante`, `guia`, `ente_publico`, `administrador` | Filtros por región, dificultad y tipo; porcentaje de hitos sellados, hitos faltantes, recorridos completados e incidencias activas; exportable a PDF. |
| **`REP-03`** | Catálogo Geográfico 3D y Afluencia | `GET /api/reportes/afluencia-hitos` | `/reportes/afluencia` | `administrador`, `ente_publico` (por competencia `D-20`) | Coordenadas 3D (`lat`, `lon`, `elevación`, `altura`), conteo de sellos válidos, calificación promedio, credenciales canjeadas y totales; exportable a PDF. |

---

## 8. Decisiones y aclaratorias

Todas las decisiones tomadas para mis módulos quedaron registradas en `docs/decisiones.md`:

| ID | Decisión | Motivo |
| --- | --- | --- |
| **`D-12`** | Separar la seguridad lógica de cada integrante en `sql/<autor>_seguridad.sql` (`gabriel_bracho_seguridad.sql`). | Mantener clara la autoría individual sobre roles y permisos al ejecutar los scripts. |
| **`D-16`** | Paleta A "Azul Orinoco + Oro" (`#14365D` / `#F2B705`, `Inter` + `JetBrains Mono`). | Uniformidad visual y contraste accesible AA en toda la aplicación. |
| **`D-20`** | Competencia territorial del `ente_publico` evaluada estrictamente por los municipios en `competencia`. | Consistencia entre la BD, los filtros de hitos y el reporte `REP-03`. |
| **`D-23`, `D-30`** | Reportes integrados en Angular con exportación PDF mediante `jspdf` + `jspdf-autotable` (`PdfExportService`). | Evita depender de un servidor externo de reportes y permite descargar los PDF directo desde la web. |
| **`D-25`** | Incorporar `paso.validado`, normalizar categorías en minúsculas, derivar día especial y sumar la pestaña *Ubicaciones 3D*. | Permite la auditoría antifraude de sellos y completa el CRUD de `REQ-02`/`REQ-03` sin cambiar el ER. |
| **`D-26`** | Agregar `/registro` con apertura automática de pasaporte (`[RR-62]`) y funciones `SECURITY DEFINER` + permisos por columna. | Cierra el flujo de entrada de turistas protegiendo las tablas de pasaporte y logros en BD. |
| **`D-27`** | Reacomodar `conforma` respetando `usa.orden_parada` al editar hitos y calcular el ETA dinámicamente. | Mantiene intactas las paradas de transporte existentes bajo `[RR-17]`/`[RR-19]`. |
| **`D-28`** | Resolver `id_perfil` desde `guia`/`comercio` al canjear credenciales y restringir moderación de reseñas a `administrador`. | Coincide exactamente con `credencial_digital.id_perfil_valida` y con `gabriel_bracho_seguridad.sql`. |
| **`D-36`** | Entregable #18: componentes UI propios, renovación visual, reglas de fecha/horario en `/credenciales`, fotos locales e historial en punto de control. | Completa la entrega UX sin riesgo sobre la base de datos desplegada. |

---

## 9. Pruebas realizadas y ramas de trabajo

### 9.1 Resumen de pruebas

| Capa | Script / Comando | Resultado observado |
| --- | --- | --- |
| **BD (Triggers y SP)** | `sql/pruebas_gabriel_bracho_triggers.sql` | 44 casos (`PASA`/`FALLA`) en transacciones con `ROLLBACK` cubriendo `[RR-05]`, `[RR-06]`, `[RR-15]`, `[RR-17]`, `[RR-18]`, `[RR-19]`, `[RR-32]`, `[RR-34]`–`[RR-37]`, `[RR-47]`, `[RR-51]`, `[RR-62]`, `[RR-63]`, `[RR-64]`, `[RR-67]` y los 3 `sp_*`. |
| **BD (Seguridad Lógica)** | `sql/pruebas_gabriel_bracho_seguridad.sql` | 32 casos (`S01`–`S32`) con `SET ROLE` probando accesos por rol, ocultamiento de columnas médicas, inmutabilidad de `paso`, permisos en `sp_*` y `SECURITY DEFINER`. |
| **Backend (NestJS)** | `npm run lint`, `npm run build`, `npm run test` | 15 archivos / 66 tests propios en verde (`hitos`, `ubicaciones`, `visitantes`, `pasaporte`, `rutas`, `credenciales`, `resenas`, `reportes`); suite completa del backend en verde (47 archivos / 278 tests), 0 warnings y 0 errores en `oxlint` y `tsc`. |
| **Frontend (Angular)** | `npm run lint`, `npm run build`, `npm run test` | 21 archivos / 41 tests propios en verde (páginas de `hitos`, `visitantes`, `pasaporte`, `rutas`, `credenciales`, `resenas`, `registro`, `inicio`, `REP-01`–`REP-03`, `PdfExportService`, `FilterBarComponent`, `CodigoQrSvgComponent`, `ToastService` y `patrimonio-imagen.util`); suite completa del frontend en verde (51 archivos / 120 tests), `ng lint` y `ng build` en verde. |

### 9.2 Ramas Gitflow conservadas

| Spec | Rama (local y `origin`) | Contenido |
| --- | --- | --- |
| `docs/specs/03-hitos-patrimoniales.md` | `feature/03-hitos-patrimoniales` | Hitos patrimoniales, categorías, horarios, co-ubicación y Ubicaciones 3D (`REQ-02`, `REQ-03`). |
| `docs/specs/05-visitantes-y-pasaporte.md` | `feature/05-visitantes-y-pasaporte` | Registro, perfil/accesibilidad, Pasaporte Digital, rangos e insignias (`REQ-22`, `VA-01`, `REQ-31`). |
| `docs/specs/08-rutas-turisticas.md` | `feature/08-rutas-turisticas` | Rutas fijas/dinámicas, secuencia `conforma U usa`, favoritas, cobertura y ETA (`REQ-08`, `REQ-09`, `REQ-26`, `REQ-27`, `REQ-30`). |
| `docs/specs/12-recorridos-credenciales-y-resenas.md` | `feature/12-recorridos-credenciales-y-resenas` | Sellos presenciales, recorridos, credenciales QR, canje y reseñas (`REQ-16`, `REQ-17`, `REQ-20`, `REQ-21`, `REQ-29`). |
| `docs/specs/14-reportes-pasaporte-y-rutas.md` | `feature/14-reportes-pasaporte-y-rutas` | Base PDF (`PdfExportService`) y reportes `REP-01`, `REP-02`, `REP-03`. |
| *(SQL triggers y seguridad)* | `feature/gabriel-seguridad-pruebas` | Triggers endurecidos, roles `rv_*`, revocación `anon`/`authenticated` y 64 pruebas SQL iniciales. |
| `docs/specs/18-componentes-ui-y-pulido-ux.md` | `feature/18-componentes-ui-y-pulido-ux` | Entregable #18: componentes UI propios, renovación visual, fotos locales y pulido UX. |
| *(Procedimientos SQL e informe)* | `feature/gabriel-procedimientos-sql` | 3 procedimientos `sp_*`, permisos `ON PROCEDURE`, 12 pruebas SQL adicionales y documento de Segunda Entrega. |
