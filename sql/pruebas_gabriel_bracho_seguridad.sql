-- =============================================================================
-- Pruebas de gabriel_bracho_seguridad.sql  (Autor: Gabriel Bracho)
-- Ejecutar como superusuario sobre una base con todos los scripts cargados.
-- Cada caso cambia de rol con SET ROLE, intenta la operacion y hace ROLLBACK.
--   psql -d <base> -f pruebas_gabriel_bracho_seguridad.sql
-- =============================================================================
\set ON_ERROR_STOP 0
\set VERBOSITY terse

\echo '== Lectura por columna en visitante ================================'
\echo 'S01 PASA  : rv_visitante consulta datos medicos y de emergencia de visitante'
BEGIN; SET ROLE rv_visitante; SELECT grupo_sanguineo, telefono_emergencia FROM visitante WHERE id_visitante = 1; ROLLBACK;

\echo 'S02 PASA  : rv_ente_publico consulta datos medicos de visitante'
BEGIN; SET ROLE rv_ente_publico; SELECT COUNT(grupo_sanguineo) AS visitantes FROM visitante; ROLLBACK;

\echo 'S03 FALLA : rv_guia intenta leer grupo_sanguineo (columna medica restringida)'
BEGIN; SET ROLE rv_guia; SELECT grupo_sanguineo FROM visitante LIMIT 1; ROLLBACK;

\echo 'S04 FALLA : rv_comercio intenta leer telefono_emergencia (columna medica restringida)'
BEGIN; SET ROLE rv_comercio; SELECT telefono_emergencia FROM visitante LIMIT 1; ROLLBACK;

\echo 'S05 PASA  : rv_guia consulta columnas no medicas de visitante (accesibilidad)'
BEGIN; SET ROLE rv_guia; SELECT id_visitante, nombres, apellidos, especificaciones_accesibilidad FROM visitante WHERE id_visitante = 3; ROLLBACK;

\echo '== Catalogos maestros (hito, rango_explorador) ====================='
\echo 'S06 FALLA : rv_visitante intenta modificar estado_operativo de un hito'
BEGIN; SET ROLE rv_visitante; UPDATE hito SET estado_operativo = 'en restauración' WHERE id_hito = 1; ROLLBACK;

\echo 'S07 FALLA : rv_visitante intenta insertar en rango_explorador'
BEGIN; SET ROLE rv_visitante; INSERT INTO rango_explorador (nombre_rango, sellos_minimos) VALUES ('Leyenda', 99); ROLLBACK;

\echo 'S08 PASA  : rv_ente_publico actualiza estado_operativo de un hito'
BEGIN; SET ROLE rv_ente_publico; UPDATE hito SET estado_operativo = 'en restauración' WHERE id_hito = 1; ROLLBACK;

\echo 'S09 FALLA : rv_ente_publico intenta modificar nombre_hito (privilegio por columna)'
BEGIN; SET ROLE rv_ente_publico; UPDATE hito SET nombre_hito = 'Nombre Alterado' WHERE id_hito = 1; ROLLBACK;

\echo 'S10 PASA  : rv_administrador registra un hito nuevo con categoria y secuencia'
BEGIN;
SET ROLE rv_administrador;
INSERT INTO hito (id_parroquia, nombre_hito, descripcion, estado_operativo, libre_acceso, id_ubicacion_geografica)
VALUES (14, 'Hito Seguridad Admin', 'Prueba admin.', 'disponible', TRUE, 1);
INSERT INTO hito_categoria (id_hito, categoria) VALUES (currval('seq_hito'), 'plaza');
SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'hito creado por admin' AS resultado;
ROLLBACK;

\echo '== Paso, pasaporte y logros (SECURITY DEFINER) ====================='
\echo 'S11 PASA  : rv_visitante estampa un sello en paso (dispara recalculo SECURITY DEFINER sin privilegio directo en logro)'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
SET ROLE rv_visitante;
INSERT INTO paso (id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE);
SELECT COUNT(*) AS logros_automaticos
  FROM logro l
  JOIN pasaporte_turistico pt USING (id_pasaporte_turistico)
 WHERE pt.id_visitante = 900;
ROLLBACK;

\echo 'S12 FALLA : rv_visitante intenta modificar un registro inmutable de paso [REQ-20]'
BEGIN; SET ROLE rv_visitante; UPDATE paso SET validado = FALSE WHERE id_paso = 1; ROLLBACK;

\echo 'S13 FALLA : rv_visitante intenta alterar manualmente su pasaporte_turistico'
BEGIN; SET ROLE rv_visitante; UPDATE pasaporte_turistico SET id_rango_explorador = 5 WHERE id_visitante = 1; ROLLBACK;

\echo 'S14 FALLA : rv_visitante intenta otorgarse un logro directamente'
BEGIN; SET ROLE rv_visitante; INSERT INTO logro (id_pasaporte_turistico, id_insignia_turistica) VALUES (1, 10); ROLLBACK;

\echo 'S15 PASA  : rv_ente_publico audita paso.validado (privilegio por columna)'
BEGIN; SET ROLE rv_ente_publico; UPDATE paso SET validado = FALSE WHERE id_paso = 1; ROLLBACK;

\echo 'S16 FALLA : rv_ente_publico intenta cambiar fecha_paso en paso'
BEGIN; SET ROLE rv_ente_publico; UPDATE paso SET fecha_paso = '2026-01-01 00:00:00' WHERE id_paso = 1; ROLLBACK;

\echo '== Operacion del turista (privilegios por columna y borrado) ======='
\echo 'S17 PASA  : rv_visitante actualiza telefono_emergencia y especificaciones_accesibilidad'
BEGIN;
SET ROLE rv_visitante;
UPDATE visitante
   SET telefono_emergencia = '+58-414-9999999',
       especificaciones_accesibilidad = 'Requiere rampa.'
 WHERE id_visitante = 1;
ROLLBACK;

\echo 'S18 FALLA : rv_visitante intenta modificar cedula_pasaporte (privilegio por columna)'
BEGIN; SET ROLE rv_visitante; UPDATE visitante SET cedula_pasaporte = 'V-00000001' WHERE id_visitante = 1; ROLLBACK;

\echo 'S19 FALLA : rv_visitante intenta DELETE fisico sobre visitante o ruta_turistica'
BEGIN; SET ROLE rv_visitante; DELETE FROM ruta_turistica WHERE id_ruta_turistica = 13; ROLLBACK;

\echo 'S20 PASA  : rv_visitante agrega y elimina una ruta en ruta_favorita'
BEGIN;
SET ROLE rv_visitante;
INSERT INTO ruta_favorita (id_visitante, id_ruta_turistica) VALUES (1, 10);
DELETE FROM ruta_favorita WHERE id_visitante = 1 AND id_ruta_turistica = 10;
ROLLBACK;

\echo 'S21 FALLA : rv_visitante intenta cambiar estado_resenia (moderacion exclusiva admin)'
BEGIN; SET ROLE rv_visitante; UPDATE evaluacion_experiencia SET estado_resenia = 'oculta por moderación' WHERE id_evaluacion_experiencia = 1; ROLLBACK;

\echo '== Canje de credenciales digitales [REQ-17] ========================'
\echo 'S22 PASA  : rv_guia canjea credencial de hito 2 (estado_pase, id_perfil_valida, fecha_hora_canje)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito)
VALUES (900, 'CRED-SEC-900', '2026-12-08 00:00:00', '10:00:00', 10, 1, 'emitido', 1, 2);
SET ROLE rv_guia;
UPDATE credencial_digital
   SET estado_pase = 'canjeado',
       id_perfil_valida = 21,
       fecha_hora_canje = '2026-12-08 11:00:00'
 WHERE id_credencial_digital = 900;
ROLLBACK;

\echo 'S23 FALLA : rv_guia intenta alterar monto_abonado de una credencial (privilegio por columna)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito)
VALUES (900, 'CRED-SEC-900', '2026-12-08 00:00:00', '10:00:00', 10, 1, 'emitido', 1, 2);
SET ROLE rv_guia;
UPDATE credencial_digital SET monto_abonado = 999 WHERE id_credencial_digital = 900;
ROLLBACK;

\echo 'S24 PASA  : rv_comercio canjea credencial de experiencia 1 asignada a su perfil (41)'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_experiencia_turistica)
VALUES (900, 'CRED-SEC-900', '2026-12-08 00:00:00', '09:00:00', 45, 2, 'emitido', 1, 1);
SET ROLE rv_comercio;
UPDATE credencial_digital
   SET estado_pase = 'canjeado',
       id_perfil_valida = 41,
       fecha_hora_canje = '2026-12-08 10:00:00'
 WHERE id_credencial_digital = 900;
ROLLBACK;

\echo '== Funciones SECURITY DEFINER y procedimientos almacenados (sp_*) =='
\echo 'S25 FALLA : rv_visitante intenta invocar fn_recalcular_pasaporte_visitante directamente'
BEGIN; SET ROLE rv_visitante; SELECT fn_recalcular_pasaporte_visitante(1); ROLLBACK;

\echo 'S26 PASA  : rv_app ejecuta fn_recalcular_pasaporte_visitante correctamente'
BEGIN; SET ROLE rv_app; SELECT fn_recalcular_pasaporte_visitante(1); ROLLBACK;

\echo 'S27 PASA  : rv_ente_publico ejecuta sp_auditar_sello_paso correctamente'
BEGIN; SET ROLE rv_ente_publico; CALL sp_auditar_sello_paso(1, FALSE); ROLLBACK;

\echo 'S28 FALLA : rv_visitante intenta ejecutar sp_auditar_sello_paso'
BEGIN; SET ROLE rv_visitante; CALL sp_auditar_sello_paso(1, FALSE); ROLLBACK;

\echo 'S29 PASA  : rv_guia ejecuta sp_canjear_credencial_digital sobre hito 2'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito)
VALUES (900, 'CRED-SEC-900', '2026-12-08 00:00:00', '10:00:00', 10, 1, 'emitido', 1, 2);
SET ROLE rv_guia;
CALL sp_canjear_credencial_digital('CRED-SEC-900', 21, '2026-12-08 11:00:00');
ROLLBACK;

\echo 'S30 FALLA : rv_visitante intenta ejecutar sp_canjear_credencial_digital'
BEGIN;
INSERT INTO credencial_digital (id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito)
VALUES (900, 'CRED-SEC-900', '2026-12-08 00:00:00', '10:00:00', 10, 1, 'emitido', 1, 2);
SET ROLE rv_visitante;
CALL sp_canjear_credencial_digital('CRED-SEC-900', 21, '2026-12-08 11:00:00');
ROLLBACK;

\echo 'S31 PASA  : rv_visitante ejecuta sp_cerrar_recorrido_ruta tras sellar los 3 hitos'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave123');
INSERT INTO visitante (id_visitante, cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, estado_cuenta, id_perfil)
VALUES (900, 'V-99900900', 'Ana', 'Prueba', 'Venezuela', 'español', '+58-414-0000900', 'O+', 'activo', 900);
INSERT INTO paso (id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)
VALUES (900, 900, 1, '2026-12-01 00:00:00', '09:00:00', TRUE),
       (901, 900, 3, '2026-12-01 00:00:00', '10:00:00', TRUE),
       (902, 900, 2, '2026-12-01 00:00:00', '11:00:00', TRUE);
SET ROLE rv_visitante;
CALL sp_cerrar_recorrido_ruta(900, 1, '2026-12-01 12:00:00');
ROLLBACK;

\echo 'S32 FALLA : rv_comercio intenta ejecutar sp_cerrar_recorrido_ruta'
BEGIN; SET ROLE rv_comercio; CALL sp_cerrar_recorrido_ruta(1, 1, '2026-12-01 12:00:00'); ROLLBACK;
