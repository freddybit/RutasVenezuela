-- =============================================================================
-- Pruebas de diego_mirabal_seguridad.sql  (Autor: Diego Mirabal)
-- Ejecutar como superusuario sobre una base con todos los scripts cargados.
-- Cada caso cambia de rol con SET ROLE, intenta la operacion y hace ROLLBACK.
--   psql -d <base> -f pruebas_diego_mirabal_seguridad.sql
-- =============================================================================
\set ON_ERROR_STOP 0
\set VERBOSITY terse

\echo '== Datos maestros =================================================='
\echo 'S01 PASA  : rv_visitante consulta estados'
BEGIN; SET ROLE rv_visitante; SELECT COUNT(*) AS estados FROM estado; ROLLBACK;

\echo 'S02 FALLA : rv_visitante intenta crear un estado'
BEGIN; SET ROLE rv_visitante;
INSERT INTO estado (id_estado, nombre_estado) VALUES (900, 'Estado Prueba'); ROLLBACK;

\echo 'S03 FALLA : rv_ente_publico intenta modificar una parada'
BEGIN; SET ROLE rv_ente_publico;
UPDATE parada_transporte SET tarifa_basica = 0 WHERE id_parada_transporte = 1; ROLLBACK;

\echo 'S04 FALLA : rv_guia intenta modificar una via'
BEGIN; SET ROLE rv_guia;
UPDATE infraestructura_fisica SET condicion_terreno = 'x' WHERE id_infraestructura_fisica = 1; ROLLBACK;

\echo 'S05 FALLA : rv_comercio intenta borrar un punto de realidad aumentada'
BEGIN; SET ROLE rv_comercio;
DELETE FROM punto_geoespacial WHERE id_punto_geoespacial = 1; ROLLBACK;

\echo 'S06 PASA  : rv_administrador registra una via con su modo (usa secuencias)'
BEGIN; SET ROLE rv_administrador;
INSERT INTO infraestructura_fisica (codigo_via, tipo_via) VALUES ('CALLE-PRUEBA', 'calle');
INSERT INTO infraestructura_modo (id_infraestructura_fisica, modo_permitido)
VALUES (currval('seq_infraestructura_fisica'), 'a pie');
SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'via registrada' AS resultado;
ROLLBACK;

\echo 'S07 PASA  : rv_administrador cierra la via 1 y el trigger RR-25 pasa sus paradas a mantenimiento'
BEGIN; SET ROLE rv_administrador;
UPDATE infraestructura_fisica SET estado_via = 'cierre total' WHERE id_infraestructura_fisica = 1;
ROLLBACK;

\echo 'S08 PASA  : rv_administrador elimina el municipio 3 con sp_eliminar_municipio'
BEGIN; SET ROLE rv_administrador; CALL sp_eliminar_municipio(3); SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'municipio eliminado' AS resultado; ROLLBACK;

\echo 'S09 PASA  : rv_visitante asigna una via a una ruta (ruta dinamica, RR-15)'
BEGIN; SET ROLE rv_visitante;
INSERT INTO se_despliega (id_ruta_turistica, id_infraestructura_fisica) VALUES (1, 20);
SELECT 'via asignada' AS resultado; ROLLBACK;

\echo 'S10 FALLA : rv_visitante intenta modificar una fila de se_despliega'
BEGIN; SET ROLE rv_visitante;
UPDATE se_despliega SET id_infraestructura_fisica = 20 WHERE id_se_despliega = 1; ROLLBACK;

\echo '== Perfil y contrasenas ============================================'
\echo 'S11 PASA  : rv_visitante ve el id_perfil'
BEGIN; SET ROLE rv_visitante; SELECT COUNT(id_perfil) AS perfiles FROM perfil; ROLLBACK;

\echo 'S12 FALLA : rv_visitante intenta leer contrasenas'
BEGIN; SET ROLE rv_visitante; SELECT contrasena FROM perfil LIMIT 1; ROLLBACK;

\echo 'S13 FALLA : rv_administrador intenta leer contrasenas'
BEGIN; SET ROLE rv_administrador; SELECT contrasena FROM perfil LIMIT 1; ROLLBACK;

\echo 'S14 PASA  : rv_app lee la contrasena para el inicio de sesion'
BEGIN; SET ROLE rv_app; SELECT COUNT(contrasena) AS contrasenas FROM perfil; ROLLBACK;

\echo 'S15 PASA  : rv_app registra un visitante (perfil + visitante; RR-52, RR-69 y pasaporte de VA-01)'
BEGIN; SET ROLE rv_app;
INSERT INTO perfil (contrasena) VALUES ('clave123');
INSERT INTO visitante (cedula_pasaporte, nombres, apellidos, pais_origen, idioma_nativo,
       telefono_emergencia, grupo_sanguineo, id_perfil)
VALUES ('V-31222333', 'Luis', 'Prueba', 'Venezuela', 'español', '0414-0000000', 'O+',
        currval('seq_perfil'));
SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'visitante registrado' AS resultado;
ROLLBACK;

\echo '== Administrador [REQ-33] =========================================='
\echo 'S16 FALLA : rv_visitante intenta ver los administradores'
BEGIN; SET ROLE rv_visitante; SELECT * FROM administrador; ROLLBACK;

\echo 'S17 FALLA : rv_ente_publico intenta ver los administradores'
BEGIN; SET ROLE rv_ente_publico; SELECT * FROM administrador; ROLLBACK;

\echo 'S18 PASA  : rv_administrador registra un administrador con fn_registrar_administrador'
BEGIN; SET ROLE rv_administrador;
SELECT fn_registrar_administrador('V-30111222', 'Carla', 'Prueba', 'carla@prueba.test', 'clave123') AS id_nuevo;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo 'S19 PASA  : rv_administrador cambia nombre y contrasena con sp_actualizar_administrador'
BEGIN; SET ROLE rv_administrador;
CALL sp_actualizar_administrador(3, p_nombre => 'Diego Alejandro', p_contrasena => 'nueva123');
SELECT nombre FROM administrador WHERE id_administrador = 3;
ROLLBACK;

\echo 'S20 FALLA : rv_administrador intenta cambiar una cedula (privilegio por columna)'
BEGIN; SET ROLE rv_administrador;
UPDATE administrador SET cedula_pasaporte = 'V-00000001' WHERE id_administrador = 3; ROLLBACK;

\echo 'S21 PASA  : rv_administrador elimina al administrador 5 con sp_eliminar_administrador'
BEGIN; SET ROLE rv_administrador; CALL sp_eliminar_administrador(5, 1); SET CONSTRAINTS ALL IMMEDIATE;
SELECT 'administrador eliminado' AS resultado; ROLLBACK;

\echo 'S22 FALLA : rv_visitante intenta usar fn_registrar_administrador'
BEGIN; SET ROLE rv_visitante;
SELECT fn_registrar_administrador('V-30111222', 'Carla', 'Prueba', 'carla@prueba.test', 'clave123'); ROLLBACK;

\echo 'S23 FALLA : rv_guia intenta usar sp_eliminar_estado'
BEGIN; SET ROLE rv_guia; CALL sp_eliminar_estado(1); ROLLBACK;

\echo 'S24 FALLA : rv_visitante intenta llamar la funcion SECURITY DEFINER de RR-52'
BEGIN; SET ROLE rv_visitante; SELECT fn_perfil_cantidad_actores(1); ROLLBACK;

\echo 'S25 FALLA : rv_administrador carece de DELETE directo sobre administrador'
BEGIN; SET ROLE rv_administrador; DELETE FROM administrador WHERE false; ROLLBACK;

\echo 'S26 FALLA : rv_app carece de DELETE directo sobre administrador'
BEGIN; SET ROLE rv_app; DELETE FROM administrador WHERE false; ROLLBACK;
