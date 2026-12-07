-- =============================================================================
-- Pruebas de freddy_fernandez_seguridad.sql  (Autor: Freddy Fernandez)
-- Ejecutar como superusuario sobre una base con todos los scripts cargados.
-- Cada caso cambia de rol con SET ROLE, intenta la operacion y hace ROLLBACK.
--   psql -d <base> -f pruebas_freddy_fernandez_seguridad.sql
-- =============================================================================
\set ON_ERROR_STOP 0
\set VERBOSITY terse

\echo '== VA-02: Cronogramas y actividades culturales ======================='
\echo 'S01 PASA  : rv_visitante consulta cronogramas y actividades'
BEGIN; SET ROLE rv_visitante; SELECT COUNT(*) AS cronogramas FROM cronograma; SELECT COUNT(*) AS actividades FROM actividad; ROLLBACK;

\echo 'S02 FALLA : rv_visitante intenta crear un cronograma'
BEGIN; SET ROLE rv_visitante;
INSERT INTO cronograma (id_hito, nombre_cronograma, fecha_inicio, fecha_fin)
VALUES (1, 'Cronograma No Autorizado', '2027-01-01 00:00:00', '2027-01-31 23:59:00');
ROLLBACK;

\echo 'S03 FALLA : rv_guia intenta cancelar una actividad'
BEGIN; SET ROLE rv_guia;
UPDATE actividad SET estado_actividad = 'Cancelada' WHERE id_actividad = 3;
ROLLBACK;

\echo 'S04 PASA  : rv_ente_publico crea cronograma y actividad usando sus secuencias'
BEGIN;
SET ROLE rv_ente_publico;
INSERT INTO cronograma (id_hito, nombre_cronograma, fecha_inicio, fecha_fin, estado_cronograma)
VALUES (1, 'Cronograma Ente Prueba', '2027-02-01 00:00:00', '2027-02-28 23:59:00', 'Activo');
INSERT INTO actividad (id_cronograma, nombre_actividad, fecha_act, tipo_act, hora_inicio, hora_fin, estado_actividad)
VALUES (currval('seq_cronograma'), 'Charla Ente Prueba', '2027-02-10 00:00:00', 'charla', '10:00:00', '12:00:00', 'Activa');
SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'cronograma y actividad creados por ente' AS resultado;
ROLLBACK;

\echo 'S05 PASA  : rv_administrador ejecuta fn_finalizar_cronogramas_vencidos()'
BEGIN; SET ROLE rv_administrador; SELECT fn_finalizar_cronogramas_vencidos() AS finalizados; ROLLBACK;

\echo 'S06 FALLA : rv_visitante intenta ejecutar fn_finalizar_cronogramas_vencidos()'
BEGIN; SET ROLE rv_visitante; SELECT fn_finalizar_cronogramas_vencidos(); ROLLBACK;

\echo '== Feature 07: Guias, comercios y privilegios por columna [D-31] ===='
\echo 'S07 PASA  : rv_visitante consulta columnas publicas de comercio (sin cuenta_bancaria)'
BEGIN; SET ROLE rv_visitante; SELECT id_comercio, rif, razon_social, categoria_comercial FROM comercio WHERE id_comercio = 1; ROLLBACK;

\echo 'S08 FALLA : rv_visitante intenta leer comercio.cuenta_bancaria (privilegio por columna)'
BEGIN; SET ROLE rv_visitante; SELECT cuenta_bancaria FROM comercio LIMIT 1; ROLLBACK;

\echo 'S09 FALLA : rv_guia intenta leer comercio.cuenta_bancaria (privilegio por columna)'
BEGIN; SET ROLE rv_guia; SELECT cuenta_bancaria FROM comercio LIMIT 1; ROLLBACK;

\echo 'S10 FALLA : rv_ente_publico intenta leer comercio.cuenta_bancaria (privilegio por columna)'
BEGIN; SET ROLE rv_ente_publico; SELECT cuenta_bancaria FROM comercio LIMIT 1; ROLLBACK;

\echo 'S11 PASA  : rv_comercio lee y actualiza su cuenta_bancaria y aforo'
BEGIN; SET ROLE rv_comercio;
SELECT cuenta_bancaria FROM comercio WHERE id_comercio = 1;
UPDATE comercio SET cuenta_bancaria = '01020001000000009999', aforo = 85 WHERE id_comercio = 1;
ROLLBACK;

\echo 'S12 FALLA : rv_comercio intenta modificar su rif (privilegio por columna + trigger)'
BEGIN; SET ROLE rv_comercio;
UPDATE comercio SET rif = 'J-99999999-9' WHERE id_comercio = 1;
ROLLBACK;

\echo 'S13 PASA  : rv_comercio agrega y retira un horario en disponible'
BEGIN; SET ROLE rv_comercio;
INSERT INTO disponible (id_comercio, id_horario) VALUES (1, 1);
DELETE FROM disponible WHERE id_comercio = 1 AND id_horario = 1;
ROLLBACK;

\echo 'S14 PASA  : rv_guia actualiza tarifa_horaria y gestiona idioma y ruta fija en sirve'
BEGIN; SET ROLE rv_guia;
UPDATE guia SET tarifa_horaria = 18.00 WHERE id_guia = 1;
INSERT INTO guia_idioma (id_guia, idioma) VALUES (1, 'portugués');
INSERT INTO sirve (id_guia, id_ruta_turistica) VALUES (1, 3);
ROLLBACK;

\echo 'S15 FALLA : rv_guia intenta modificar rtn (privilegio por columna + trigger)'
BEGIN; SET ROLE rv_guia;
UPDATE guia SET rtn = 'RTN-00000' WHERE id_guia = 1;
ROLLBACK;

\echo 'S16 FALLA : rv_guia intenta insertar un nuevo guia en guia'
BEGIN; SET ROLE rv_guia;
INSERT INTO guia (rtn, codigo_licencia, acreditacion, anios_trayectoria, tarifa_horaria, id_perfil)
VALUES ('RTN-99999', 'LIC-999', 'Prueba', 1, 10, 21);
ROLLBACK;

\echo 'S17 PASA  : rv_app consulta guia y comercio completos para auth y API'
BEGIN; SET ROLE rv_app;
SELECT COUNT(*) AS guias FROM guia;
SELECT COUNT(cuenta_bancaria) AS comercios FROM comercio;
ROLLBACK;

\echo '== Feature 10: Experiencias turisticas promocionales [D-32] =========='
\echo 'S18 PASA  : rv_comercio crea una experiencia turistica con hito en incluye'
BEGIN; SET ROLE rv_comercio;
INSERT INTO experiencia_turistica (titulo, fecha_activacion, precio_total, cupo_maximo_por_grupo, porcentaje_descuento, fecha_vencimiento, id_ruta_turistica, id_guia, id_comercio)
VALUES ('Experiencia Seguridad Comercio', '2027-03-01 00:00:00', 40, 10, 5, '2027-04-01 23:59:00', 1, 1, 1);
INSERT INTO incluye (id_experiencia_turistica, id_hito) VALUES (currval('seq_experiencia_turistica'), 1);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'experiencia creada por comercio' AS resultado;
ROLLBACK;

\echo 'S19 PASA  : rv_guia crea una experiencia turistica con hito en incluye'
BEGIN; SET ROLE rv_guia;
INSERT INTO experiencia_turistica (titulo, fecha_activacion, precio_total, cupo_maximo_por_grupo, porcentaje_descuento, fecha_vencimiento, id_ruta_turistica, id_guia, id_comercio)
VALUES ('Experiencia Seguridad Guia', '2027-04-01 00:00:00', 45, 12, 10, '2027-05-01 23:59:00', 1, 1, 1);
INSERT INTO incluye (id_experiencia_turistica, id_hito) VALUES (currval('seq_experiencia_turistica'), 1);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'experiencia creada por guia' AS resultado;
ROLLBACK;

\echo 'S20 FALLA : rv_visitante intenta crear una experiencia turistica'
BEGIN; SET ROLE rv_visitante;
INSERT INTO experiencia_turistica (titulo, fecha_activacion, precio_total, cupo_maximo_por_grupo, porcentaje_descuento, fecha_vencimiento, id_ruta_turistica, id_guia, id_comercio)
VALUES ('Experiencia Prohibida', '2027-03-01 00:00:00', 40, 10, 5, '2027-04-01 23:59:00', 1, 1, 1);
ROLLBACK;

\echo 'S21 FALLA : rv_ente_publico intenta modificar una experiencia turistica'
BEGIN; SET ROLE rv_ente_publico;
UPDATE experiencia_turistica SET precio_total = 1 WHERE id_experiencia_turistica = 1;
ROLLBACK;

\echo '== Feature 11: Incidencias en ruta (reporte_ruta) [D-33] ============'
\echo 'S22 PASA  : rv_visitante inserta reporte preliminar y edita reporte preliminar 900'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '08:00:00', 'Reporte preliminar inicial.', 'preliminar', 'bajo', 1, 1);
SET ROLE rv_visitante;
INSERT INTO reporte_ruta (fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (LOCALTIMESTAMP, '09:00:00', 'Bache en acceso principal.', 'preliminar', 'bajo', 1, 1);
UPDATE reporte_ruta SET narrativa_evento = 'Texto corregido en preliminar', nivel_severidad = 'medio' WHERE id_reporte_ruta = 900;
ROLLBACK;

\echo 'S23 FALLA : rv_visitante intenta cambiar estado_operativo de reporte_ruta (privilegio por columna)'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '08:00:00', 'Reporte preliminar inicial.', 'preliminar', 'bajo', 1, 1);
SET ROLE rv_visitante;
UPDATE reporte_ruta SET estado_operativo = 'activo' WHERE id_reporte_ruta = 900;
ROLLBACK;

\echo 'S24 FALLA : rv_guia intenta editar narrativa de reporte activo 6 (trigger D-33)'
BEGIN; SET ROLE rv_guia;
UPDATE reporte_ruta SET narrativa_evento = 'Alteracion fuera de preliminar' WHERE id_reporte_ruta = 6;
ROLLBACK;

\echo 'S25 PASA  : rv_ente_publico consulta, verifica y actualiza reportes en reporte_ruta'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '08:00:00', 'Reporte preliminar para verificar.', 'preliminar', 'bajo', 1, 1);
SET ROLE rv_ente_publico;
UPDATE reporte_ruta
   SET estado_operativo = 'activo',
       id_ente_verifica = 6,
       fecha_resolucion = CURRENT_TIMESTAMP + INTERVAL '10 days'
 WHERE id_reporte_ruta = 900;
ROLLBACK;

\echo 'S26 FALLA : rv_ente_publico intenta DELETE fisico sobre reporte_ruta'
BEGIN; SET ROLE rv_ente_publico;
DELETE FROM reporte_ruta WHERE id_reporte_ruta = 6;
ROLLBACK;

\echo 'S27 FALLA : rv_administrador intenta modificar un reporte_ruta (solo lectura)'
BEGIN; SET ROLE rv_administrador;
UPDATE reporte_ruta SET nivel_severidad = 'crítico' WHERE id_reporte_ruta = 6;
ROLLBACK;

\echo 'S28 FALLA : rv_comercio intenta insertar un reporte_ruta (solo lectura)'
BEGIN; SET ROLE rv_comercio;
INSERT INTO reporte_ruta (fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (LOCALTIMESTAMP, '09:00:00', 'No autorizado', 'preliminar', 'bajo', 41, 1);
ROLLBACK;

\echo '== Procedimientos almacenados (sp_*) y funciones de trigger =========='
\echo 'S29 PASA  : rv_administrador ejecuta sp_finalizar_cronograma y sp_cancelar_actividad'
BEGIN; SET ROLE rv_administrador;
CALL sp_cancelar_actividad(3);
CALL sp_finalizar_cronograma(2);
ROLLBACK;

\echo 'S30 FALLA : rv_visitante intenta ejecutar sp_finalizar_cronograma'
BEGIN; SET ROLE rv_visitante; CALL sp_finalizar_cronograma(2); ROLLBACK;

\echo 'S31 PASA  : rv_ente_publico ejecuta sp_verificar_incidencia, sp_prorrogar_incidencia y sp_cerrar_incidencia'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '08:00:00', 'Reporte preliminar SP seguridad.', 'preliminar', 'bajo', 1, 1);
SET ROLE rv_ente_publico;
CALL sp_verificar_incidencia(900, 6, (CURRENT_TIMESTAMP + INTERVAL '10 days')::timestamp, 'medio');
CALL sp_prorrogar_incidencia(6, TIMESTAMP '2027-06-30 23:59:00', 'Ampliacion autorizada.');
CALL sp_cerrar_incidencia(6, 9);
ROLLBACK;

\echo 'S32 FALLA : rv_administrador intenta ejecutar sp_verificar_incidencia (exclusivo ente_publico / rv_app)'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '08:00:00', 'Reporte preliminar SP admin.', 'preliminar', 'bajo', 1, 1);
SET ROLE rv_administrador;
CALL sp_verificar_incidencia(900, 6, (CURRENT_TIMESTAMP + INTERVAL '10 days')::timestamp, 'medio');
ROLLBACK;

\echo 'S33 FALLA : rv_guia intenta ejecutar sp_cerrar_incidencia'
BEGIN; SET ROLE rv_guia; CALL sp_cerrar_incidencia(6, 9); ROLLBACK;

\echo 'S34 FALLA : rv_visitante intenta ejecutar sp_prorrogar_incidencia'
BEGIN; SET ROLE rv_visitante;
CALL sp_prorrogar_incidencia(6, TIMESTAMP '2027-06-30 23:59:00', 'Intento no autorizado');
ROLLBACK;

\echo 'S35 FALLA : rv_visitante intenta invocar una funcion de trigger directamente'
BEGIN; SET ROLE rv_visitante; SELECT fn_reporte_validar(); ROLLBACK;
