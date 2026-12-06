-- =============================================================================
-- Pruebas de gabriel_bracho_triggers.sql  (Autor: Gabriel Bracho)
-- Ejecutar sobre una base cargada con create, alter, insert y los scripts de
-- triggers. Cada caso corre en su propia transaccion y termina en ROLLBACK,
-- asi que no cambia los datos. SET CONSTRAINTS ALL IMMEDIATE fuerza a que los
-- triggers diferidos se evaluen antes del ROLLBACK.
--   psql -d <base> -f pruebas_gabriel_bracho_triggers.sql
-- Cada caso indica si debe PASAR o FALLAR y con que regla.
-- =============================================================================
\set ON_ERROR_STOP 0
\set VERBOSITY terse

\echo '== RR-05 y RR-06 (Hitos: horario obligatorio y categoria) =========='
\echo '01 PASA  : hito nuevo sin libre acceso con categoria y horario en cuenta_con'
BEGIN;
INSERT INTO hito (id_hito, id_parroquia, nombre_hito, descripcion, estado_operativo, libre_acceso, id_ubicacion_geografica)
VALUES (900, 14, 'Museo Prueba RR05', 'Hito de prueba con horario y categoria.', 'disponible', FALSE, 1);
INSERT INTO hito_categoria (id_hito_categoria, id_hito, categoria) VALUES (900, 900, 'museo');
INSERT INTO cuenta_con (id_cuenta_con, id_hito, id_horario, dia_especial, fecha) VALUES (900, 900, 1, FALSE, NULL);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT id_hito, nombre_hito FROM hito WHERE id_hito = 900;
ROLLBACK;

\echo '02 PASA  : hito nuevo de libre acceso con categoria y sin horarios'
BEGIN;
INSERT INTO hito (id_hito, id_parroquia, nombre_hito, descripcion, estado_operativo, libre_acceso, id_ubicacion_geografica)
VALUES (900, 14, 'Plaza Prueba RR05', 'Hito de prueba libre acceso.', 'disponible', TRUE, 1);
INSERT INTO hito_categoria (id_hito_categoria, id_hito, categoria) VALUES (900, 900, 'plaza');
SET CONSTRAINTS ALL IMMEDIATE;
SELECT id_hito, libre_acceso FROM hito WHERE id_hito = 900;
ROLLBACK;

\echo '03 FALLA [RR-05]: hito nuevo sin libre acceso pero sin horarios en cuenta_con'
BEGIN;
INSERT INTO hito (id_hito, id_parroquia, nombre_hito, descripcion, estado_operativo, libre_acceso, id_ubicacion_geografica)
VALUES (900, 14, 'Museo Sin Horario', 'Falta horario.', 'disponible', FALSE, 1);
INSERT INTO hito_categoria (id_hito_categoria, id_hito, categoria) VALUES (900, 900, 'museo');
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '04 FALLA [RR-05]: cambiar a libre_acceso = FALSE un hito existente sin horarios (hito 1)'
BEGIN;
UPDATE hito SET libre_acceso = FALSE WHERE id_hito = 1;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '05 FALLA [RR-05]: borrar todos los horarios del hito 2 (sin libre acceso)'
BEGIN;
DELETE FROM cuenta_con WHERE id_hito = 2;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '06 FALLA [RR-06]: hito nuevo de libre acceso sin categoria en hito_categoria'
BEGIN;
INSERT INTO hito (id_hito, id_parroquia, nombre_hito, descripcion, estado_operativo, libre_acceso, id_ubicacion_geografica)
VALUES (900, 14, 'Plaza Sin Categoria', 'Falta categoria.', 'disponible', TRUE, 1);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '07 FALLA [RR-06]: borrar todas las categorias del hito 1'
BEGIN;
DELETE FROM hito_categoria WHERE id_hito = 1;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '08 PASA  : borrar un hito completo (CASCADE borra categorias y horarios sin disparar RR-05/RR-06)'
BEGIN;
INSERT INTO hito (id_hito, id_parroquia, nombre_hito, descripcion, estado_operativo, libre_acceso, id_ubicacion_geografica)
VALUES (900, 14, 'Hito Borrable', 'Prueba cascade.', 'disponible', FALSE, 1);
INSERT INTO hito_categoria (id_hito_categoria, id_hito, categoria) VALUES (900, 900, 'histórico');
INSERT INTO cuenta_con (id_cuenta_con, id_hito, id_horario, dia_especial, fecha) VALUES (900, 900, 1, FALSE, NULL);
SET CONSTRAINTS ALL IMMEDIATE;
DELETE FROM hito WHERE id_hito = 900;
SET CONSTRAINTS ALL IMMEDIATE;
SELECT COUNT(*) AS quedan_hitos FROM hito WHERE id_hito = 900;
ROLLBACK;

\echo '== RR-15, RR-17, RR-19 y guardia de rutas fijas ==================='
\echo '09 PASA  : ruta nueva con 2 hitos en conforma y 1 via en se_despliega'
BEGIN;
INSERT INTO ruta_turistica (id_ruta_turistica, id_municipio, nombre_recorrido, duracion, nivel_dificultad, estado_ruta)
VALUES (900, 12, 'Ruta Prueba RR15', 2.5, 'baja', 'activa');
INSERT INTO conforma (id_conforma, id_ruta_turistica, id_hito, orden) VALUES (900, 900, 1, 1), (901, 900, 2, 2);
INSERT INTO se_despliega (id_se_despliega, id_ruta_turistica, id_infraestructura_fisica) VALUES (900, 900, 1);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT id_ruta_turistica, nombre_recorrido FROM ruta_turistica WHERE id_ruta_turistica = 900;
ROLLBACK;

\echo '10 FALLA [RR-15]: ruta nueva con solo 1 hito en conforma'
BEGIN;
INSERT INTO ruta_turistica (id_ruta_turistica, id_municipio, nombre_recorrido, duracion, nivel_dificultad, estado_ruta)
VALUES (900, 12, 'Ruta Un Hito', 2.0, 'baja', 'activa');
INSERT INTO conforma (id_conforma, id_ruta_turistica, id_hito, orden) VALUES (900, 900, 1, 1);
INSERT INTO se_despliega (id_se_despliega, id_ruta_turistica, id_infraestructura_fisica) VALUES (900, 900, 1);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '11 FALLA [RR-15]: ruta nueva con 2 hitos pero sin vias en se_despliega'
BEGIN;
INSERT INTO ruta_turistica (id_ruta_turistica, id_municipio, nombre_recorrido, duracion, nivel_dificultad, estado_ruta)
VALUES (900, 12, 'Ruta Sin Vias', 2.0, 'baja', 'activa');
INSERT INTO conforma (id_conforma, id_ruta_turistica, id_hito, orden) VALUES (900, 900, 1, 1), (901, 900, 2, 2);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '12 FALLA [RR-15]: borrar todas las vias en se_despliega de la ruta 1'
BEGIN;
DELETE FROM se_despliega WHERE id_ruta_turistica = 1;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '13 PASA  : secuencia unificada usa (parada orden 1) + conforma (hitos orden 2 y 3)'
BEGIN;
INSERT INTO ruta_turistica (id_ruta_turistica, id_municipio, nombre_recorrido, duracion, nivel_dificultad, estado_ruta)
VALUES (900, 12, 'Ruta Mixta RR17', 3.0, 'baja', 'activa');
INSERT INTO usa (id_usa, id_ruta_turistica, id_parada_transporte, orden_parada) VALUES (900, 900, 1, 1);
INSERT INTO conforma (id_conforma, id_ruta_turistica, id_hito, orden) VALUES (900, 900, 1, 2), (901, 900, 2, 3);
INSERT INTO se_despliega (id_se_despliega, id_ruta_turistica, id_infraestructura_fisica) VALUES (900, 900, 1);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'secuencia mixta 1-2-3 valida' AS resultado;
ROLLBACK;

\echo '14 FALLA [RR-17]: colision entre usa (orden_parada = 1) y conforma (orden = 1)'
BEGIN;
INSERT INTO ruta_turistica (id_ruta_turistica, id_municipio, nombre_recorrido, duracion, nivel_dificultad, estado_ruta)
VALUES (900, 12, 'Ruta Colision RR17', 3.0, 'baja', 'activa');
INSERT INTO usa (id_usa, id_ruta_turistica, id_parada_transporte, orden_parada) VALUES (900, 900, 1, 1);
INSERT INTO conforma (id_conforma, id_ruta_turistica, id_hito, orden) VALUES (900, 900, 1, 1), (901, 900, 2, 2);
INSERT INTO se_despliega (id_se_despliega, id_ruta_turistica, id_infraestructura_fisica) VALUES (900, 900, 1);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '15 FALLA [RR-19]: salto en secuencia de conforma (ordenes 1 y 3 sin posicion 2)'
BEGIN;
INSERT INTO ruta_turistica (id_ruta_turistica, id_municipio, nombre_recorrido, duracion, nivel_dificultad, estado_ruta)
VALUES (900, 12, 'Ruta Con Salto RR19', 3.0, 'baja', 'activa');
INSERT INTO conforma (id_conforma, id_ruta_turistica, id_hito, orden) VALUES (900, 900, 1, 1), (901, 900, 2, 3);
INSERT INTO se_despliega (id_se_despliega, id_ruta_turistica, id_infraestructura_fisica) VALUES (900, 900, 1);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '16 FALLA : rv_visitante intenta crear una ruta fija (id_visitante_creador IS NULL)'
BEGIN;
SET ROLE rv_visitante;
INSERT INTO ruta_turistica (id_municipio, nombre_recorrido, duracion, nivel_dificultad, estado_ruta, id_visitante_creador)
VALUES (12, 'Ruta Fija Ilegal Visitante', 2.0, 'baja', 'activa', NULL);
ROLLBACK;

\echo '17 PASA  : rv_visitante crea ruta dinamica (id_visitante_creador = 1) con 2 hitos y 1 via'
BEGIN;
SET ROLE rv_visitante;
INSERT INTO ruta_turistica (id_municipio, nombre_recorrido, duracion, nivel_dificultad, preferencia_transporte, hora_inicio, estado_ruta, id_visitante_creador)
VALUES (12, 'Ruta Dinamica Visitante 1', 2.0, 'baja', 'a pie', '09:00:00', 'activa', 1);
INSERT INTO conforma (id_ruta_turistica, id_hito, orden)
VALUES (currval('seq_ruta_turistica'), 1, 1), (currval('seq_ruta_turistica'), 2, 2);
INSERT INTO se_despliega (id_ruta_turistica, id_infraestructura_fisica)
VALUES (currval('seq_ruta_turistica'), 1);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'ruta dinamica creada' AS resultado;
ROLLBACK;

\echo '== RR-32, RR-35, RR-36, RR-37 (Credenciales digitales) ============='
\echo '18 FALLA [RR-32]: emitir credencial para el hito 1 (libre_acceso = TRUE)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito)
VALUES (900, 'CRED-TEST-900', '2026-12-08 00:00:00', '10:00:00', 5, 1, 'emitido', 1, 1);
ROLLBACK;

\echo '19 PASA  : canje de credencial de hito 2 en horario regular (martes 11:00) por guia'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito)
VALUES (900, 'CRED-TEST-900', '2026-12-08 00:00:00', '10:00:00', 10, 2, 'emitido', 1, 2);
UPDATE credencial_digital
   SET estado_pase = 'canjeado',
       id_perfil_valida = 21,
       fecha_hora_canje = '2026-12-08 11:00:00'
 WHERE id_credencial_digital = 900;
SELECT codigo_credencial, estado_pase, id_perfil_valida FROM credencial_digital WHERE id_credencial_digital = 900;
ROLLBACK;

\echo '20 FALLA [RR-36]: canje de credencial de hito 2 fuera de horario (martes 19:00)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito)
VALUES (900, 'CRED-TEST-900', '2026-12-08 00:00:00', '10:00:00', 10, 2, 'emitido', 1, 2);
UPDATE credencial_digital
   SET estado_pase = 'canjeado',
       id_perfil_valida = 21,
       fecha_hora_canje = '2026-12-08 19:00:00'
 WHERE id_credencial_digital = 900;
ROLLBACK;

\echo '21 PASA  : canje de credencial de hito 2 en fecha especial 2026-07-24 a las 20:00 (horario 06:00-22:00)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito, id_perfil_valida, fecha_hora_canje)
VALUES (900, 'CRED-TEST-900', '2026-07-24 00:00:00', '19:00:00', 10, 1, 'canjeado', 1, 2, 21, '2026-07-24 20:00:00');
SELECT codigo_credencial, estado_pase FROM credencial_digital WHERE id_credencial_digital = 900;
ROLLBACK;

\echo '22 FALLA [RR-35]: canje de credencial con perfil de visitante (id_perfil_valida = 1)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito, id_perfil_valida, fecha_hora_canje)
VALUES (900, 'CRED-TEST-900', '2026-12-08 00:00:00', '10:00:00', 10, 1, 'canjeado', 1, 2, 1, '2026-12-08 11:00:00');
ROLLBACK;

\echo '23 FALLA [RR-37]: credencial de experiencia 1 con beneficiarios (16) mayor al cupo (15)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_experiencia_turistica)
VALUES (900, 'CRED-TEST-900', '2026-12-08 00:00:00', '09:00:00', 100, 16, 'emitido', 1, 1);
ROLLBACK;

\echo '24 FALLA [RR-37]: credencial de experiencia 1 fuera de fecha de vigencia (2027-01-15)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_experiencia_turistica)
VALUES (900, 'CRED-TEST-900', '2027-01-15 00:00:00', '09:00:00', 45, 2, 'emitido', 1, 1);
ROLLBACK;

\echo '25 FALLA [RR-35]: canje de experiencia 1 por guia ajeno (id_perfil = 22 en vez de 21 o comercio 41)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_experiencia_turistica, id_perfil_valida, fecha_hora_canje)
VALUES (900, 'CRED-TEST-900', '2026-12-08 00:00:00', '09:00:00', 45, 2, 'canjeado', 1, 1, 22, '2026-12-08 10:00:00');
ROLLBACK;

\echo '26 PASA  : canje de experiencia 1 por su comercio promotor autorizado (id_perfil = 41)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_experiencia_turistica, id_perfil_valida, fecha_hora_canje)
VALUES (900, 'CRED-TEST-900', '2026-12-08 00:00:00', '09:00:00', 45, 2, 'canjeado', 1, 1, 41, '2026-12-08 10:00:00');
SELECT codigo_credencial, estado_pase, id_perfil_valida FROM credencial_digital WHERE id_credencial_digital = 900;
ROLLBACK;

\echo '== RR-47 y RR-18 (Recorridos completados y contador) ================='
\echo '27 FALLA [RR-47]: completar recorrido de ruta 1 sin sellos en sus hitos (visitante nuevo)'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO recorrido (id_recorrido, id_visitante, id_ruta_turistica, fecha_completado, completado)
VALUES (900, 900, 1, '2026-12-01 12:00:00', TRUE);
ROLLBACK;

\echo '28 PASA  : completar recorrido tras sellar los 3 hitos (1, 3, 2) incrementa recorridos_realizados [RR-18]'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO paso (id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE),
       (901, 900, 3, '2026-12-01 00:00:00', '10:00:00', TRUE),
       (902, 900, 2, '2026-12-01 00:00:00', '11:00:00', TRUE);
SELECT recorridos_realizados AS antes FROM ruta_turistica WHERE id_ruta_turistica = 1;
INSERT INTO recorrido (id_recorrido, id_visitante, id_ruta_turistica, fecha_completado, completado)
VALUES (900, 900, 1, '2026-12-01 12:00:00', TRUE);
SELECT recorridos_realizados AS despues FROM ruta_turistica WHERE id_ruta_turistica = 1;
ROLLBACK;

\echo '29 PASA  : reabrir o borrar recorrido completado decrementa recorridos_realizados [RR-18]'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO paso (id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE),
       (901, 900, 3, '2026-12-01 00:00:00', '10:00:00', TRUE),
       (902, 900, 2, '2026-12-01 00:00:00', '11:00:00', TRUE);
INSERT INTO recorrido (id_recorrido, id_visitante, id_ruta_turistica, fecha_completado, completado)
VALUES (900, 900, 1, '2026-12-01 12:00:00', TRUE);
DELETE FROM recorrido WHERE id_recorrido = 900;
SELECT recorridos_realizados AS restaurado FROM ruta_turistica WHERE id_ruta_turistica = 1;
ROLLBACK;

\echo '== RR-51 (Evaluacion de experiencia) =============================='
\echo '30 FALLA [RR-51]: evaluar ruta 1 sin haber completado su recorrido'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO evaluacion_experiencia (id_evaluacion_experiencia, codigo_resenia, calificacion, indice_seguridad, fecha_emision, opinion, id_visitante, id_ruta_turistica)
VALUES (900, 'RES-TEST-900', 5, 5, CURRENT_TIMESTAMP, 'Sin recorrido.', 900, 1);
ROLLBACK;

\echo '31 FALLA [RR-51]: evaluar hito 1 sin sello presencial valido'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO evaluacion_experiencia (id_evaluacion_experiencia, codigo_resenia, calificacion, indice_seguridad, fecha_emision, opinion, id_visitante, id_hito)
VALUES (900, 'RES-TEST-900', 5, 5, CURRENT_TIMESTAMP, 'Sin sello.', 900, 1);
ROLLBACK;

\echo '32 PASA  : visitante con sello valido en hito 1 emite resena correctamente'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO paso (id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE);
INSERT INTO evaluacion_experiencia (id_evaluacion_experiencia, codigo_resenia, calificacion, indice_seguridad, fecha_emision, opinion, verificacion, estado_resenia, id_visitante, id_hito)
VALUES (900, 'RES-TEST-900', 5, 5, CURRENT_TIMESTAMP, 'Excelente plaza.', TRUE, 'visible', 900, 1);
SELECT codigo_resenia, calificacion, estado_resenia FROM evaluacion_experiencia WHERE id_evaluacion_experiencia = 900;
ROLLBACK;

\echo '33 FALLA [RR-51]: segundo intento de resena del mismo visitante sobre el hito 1'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO paso (id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE);
INSERT INTO evaluacion_experiencia (id_evaluacion_experiencia, codigo_resenia, calificacion, indice_seguridad, fecha_emision, opinion, id_visitante, id_hito)
VALUES (900, 'RES-TEST-900', 5, 5, CURRENT_TIMESTAMP, 'Primera resena.', 900, 1);
INSERT INTO evaluacion_experiencia (id_evaluacion_experiencia, codigo_resenia, calificacion, indice_seguridad, fecha_emision, opinion, id_visitante, id_hito)
VALUES (901, 'RES-TEST-901', 4, 4, CURRENT_TIMESTAMP, 'Resena duplicada.', 900, 1);
ROLLBACK;

\echo '== VA-01: RR-62, RR-63, RR-64 y RR-67 (Pasaporte, rangos y logros) ='
\echo '34 PASA  : crear visitante abre automaticamente su pasaporte activo en rango Novato [RR-62]'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
SELECT pt.codigo_pasaporte, pt.estado_pasaporte, re.nombre_rango
  FROM pasaporte_turistico pt
  LEFT JOIN rango_explorador re USING (id_rango_explorador)
 WHERE pt.id_visitante = 900;
ROLLBACK;

\echo '35 PASA  : inactivar visitante sincroniza estado_pasaporte = inactivo [RR-63]'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
UPDATE visitante SET estado_cuenta = 'inactivo' WHERE id_visitante = 900;
SELECT estado_pasaporte FROM pasaporte_turistico WHERE id_visitante = 900;
ROLLBACK;

\echo '36 FALLA [RR-63]: desincronizar pasaporte poniendo inactivo con visitante activo'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
UPDATE pasaporte_turistico SET estado_pasaporte = 'inactivo' WHERE id_visitante = 900;
ROLLBACK;

\echo '37 PASA  : sellos suben rango a Caminante y otorgan insignia 1; al invalidarlos se revoca logro [RR-64/RR-67]'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO paso (id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE),
       (901, 900, 2, '2026-12-01 00:00:00', '10:00:00', TRUE);
SELECT re.nombre_rango AS rango_con_2_sellos,
       (SELECT COUNT(*) FROM logro l JOIN pasaporte_turistico pt USING (id_pasaporte_turistico)
         WHERE pt.id_visitante = 900 AND l.id_insignia_turistica = 1) AS tiene_insignia_1
  FROM pasaporte_turistico pt
  LEFT JOIN rango_explorador re USING (id_rango_explorador)
 WHERE pt.id_visitante = 900;
UPDATE paso SET validado = FALSE WHERE id_visitante = 900;
SELECT re.nombre_rango AS rango_tras_invalidar,
       (SELECT COUNT(*) FROM logro l JOIN pasaporte_turistico pt USING (id_pasaporte_turistico)
         WHERE pt.id_visitante = 900 AND l.id_insignia_turistica = 1) AS logros_restantes
  FROM pasaporte_turistico pt
  LEFT JOIN rango_explorador re USING (id_rango_explorador)
 WHERE pt.id_visitante = 900;
ROLLBACK;

\echo '38 PASA  : completar ruta 1 otorga automaticamente la insignia de ruta 13 [RR-67]'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO paso (id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE),
       (901, 900, 3, '2026-12-01 00:00:00', '10:00:00', TRUE),
       (902, 900, 2, '2026-12-01 00:00:00', '11:00:00', TRUE);
INSERT INTO recorrido (id_recorrido, id_visitante, id_ruta_turistica, fecha_completado, completado)
VALUES (900, 900, 1, '2026-12-01 12:00:00', TRUE);
SELECT COUNT(*) AS obtuvo_insignia_13
  FROM logro l
  JOIN pasaporte_turistico pt USING (id_pasaporte_turistico)
 WHERE pt.id_visitante = 900
   AND l.id_insignia_turistica = 13;
ROLLBACK;

\echo '== Procedimientos almacenados (sp_auditar_sello_paso, sp_canjear, sp_cerrar) ='
\echo '39 PASA  : sp_auditar_sello_paso invalida sello y recalcula rango/logro'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO paso (id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE);
CALL sp_auditar_sello_paso(900, FALSE);
SELECT validado,
       (SELECT COUNT(*) FROM logro l JOIN pasaporte_turistico pt USING (id_pasaporte_turistico) WHERE pt.id_visitante = 900) AS logros_tras_auditoria
  FROM paso
 WHERE id_paso = 900;
ROLLBACK;

\echo '40 FALLA : sp_auditar_sello_paso falla si el sello no existe'
BEGIN;
CALL sp_auditar_sello_paso(999999, FALSE);
ROLLBACK;

\echo '41 PASA  : sp_canjear_credencial_digital canjea pase emitido dentro de horario'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito)
VALUES (900, 'CRED-TEST-900', '2026-12-08 00:00:00', '10:00:00', 10, 1, 'emitido', 1, 2);
CALL sp_canjear_credencial_digital('CRED-TEST-900', 21, '2026-12-08 11:00:00');
SELECT codigo_credencial, estado_pase, id_perfil_valida FROM credencial_digital WHERE id_credencial_digital = 900;
ROLLBACK;

\echo '42 FALLA [RR-34]: sp_canjear_credencial_digital rechaza doble canje'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito)
VALUES (900, 'CRED-TEST-900', '2026-12-08 00:00:00', '10:00:00', 10, 1, 'emitido', 1, 2);
CALL sp_canjear_credencial_digital('CRED-TEST-900', 21, '2026-12-08 11:00:00');
CALL sp_canjear_credencial_digital('CRED-TEST-900', 21, '2026-12-08 12:00:00');
ROLLBACK;

\echo '43 PASA  : sp_cerrar_recorrido_ruta completa ruta 1 tras sellos y otorga insignia 13'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO paso (id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE),
       (901, 900, 3, '2026-12-01 00:00:00', '10:00:00', TRUE),
       (902, 900, 2, '2026-12-01 00:00:00', '11:00:00', TRUE);
CALL sp_cerrar_recorrido_ruta(900, 1, '2026-12-01 12:00:00');
SELECT r.completado,
       (SELECT recorridos_realizados FROM ruta_turistica WHERE id_ruta_turistica = 1) AS total_ruta_1,
       (SELECT COUNT(*) FROM logro l JOIN pasaporte_turistico pt USING (id_pasaporte_turistico) WHERE pt.id_visitante = 900 AND l.id_insignia_turistica = 13) AS tiene_insignia_13
  FROM recorrido r
 WHERE r.id_visitante = 900 AND r.id_ruta_turistica = 1;
ROLLBACK;

\echo '44 FALLA [RR-47]: sp_cerrar_recorrido_ruta falla si faltan sellos validos'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
CALL sp_cerrar_recorrido_ruta(900, 1, '2026-12-01 12:00:00');
ROLLBACK;
