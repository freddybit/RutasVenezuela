-- =============================================================================
-- Pruebas de diego_mirabal_triggers.sql  (Autor: Diego Mirabal)
-- Ejecutar sobre una base cargada con create, alter, insert y los scripts de
-- triggers. Cada caso corre en su propia transaccion y termina en ROLLBACK,
-- asi que no cambia los datos. SET CONSTRAINTS ALL IMMEDIATE fuerza a que los
-- triggers diferidos se evaluen antes del ROLLBACK.
--   psql -d <base> -f pruebas_diego_mirabal_triggers.sql
-- Cada caso indica si debe PASAR o FALLAR y con que regla.
-- =============================================================================
\set ON_ERROR_STOP 0
\set VERBOSITY terse

\echo '== RR-01 =========================================================='
\echo '01 PASA  : estado nuevo con su municipio en la misma transaccion'
BEGIN;
INSERT INTO estado (id_estado, nombre_estado) VALUES (900, 'Estado Prueba');
INSERT INTO municipio (id_municipio, id_estado, nombre_municipio) VALUES (900, 900, 'Municipio Prueba');
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '02 FALLA [RR-01]: estado nuevo sin municipios'
BEGIN;
INSERT INTO estado (id_estado, nombre_estado) VALUES (900, 'Estado Prueba');
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '03 FALLA [RR-01]: borrar el unico municipio de un estado'
BEGIN;
INSERT INTO estado (id_estado, nombre_estado) VALUES (900, 'Estado Prueba');
INSERT INTO municipio (id_municipio, id_estado, nombre_municipio) VALUES (900, 900, 'Municipio Prueba');
SET CONSTRAINTS ALL IMMEDIATE;
DELETE FROM municipio WHERE id_municipio = 900;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '04 FALLA [RR-01]: mover el unico municipio de un estado a otro estado'
BEGIN;
INSERT INTO estado (id_estado, nombre_estado) VALUES (900, 'Estado Prueba');
INSERT INTO municipio (id_municipio, id_estado, nombre_municipio) VALUES (900, 900, 'Municipio Prueba');
SET CONSTRAINTS ALL IMMEDIATE;
UPDATE municipio SET id_estado = 1 WHERE id_municipio = 900;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '== RR-21 =========================================================='
\echo '05 PASA  : via nueva con un modo permitido'
BEGIN;
INSERT INTO infraestructura_fisica (id_infraestructura_fisica, codigo_via, tipo_via)
VALUES (900, 'CALLE-PRUEBA', 'calle');
INSERT INTO infraestructura_modo (id_infraestructura_fisica, modo_permitido) VALUES (900, 'a pie');
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '06 FALLA [RR-21]: via nueva sin modos'
BEGIN;
INSERT INTO infraestructura_fisica (id_infraestructura_fisica, codigo_via, tipo_via)
VALUES (900, 'CALLE-PRUEBA', 'calle');
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '07 FALLA [RR-21]: quitar todos los modos de la via 1'
BEGIN;
DELETE FROM infraestructura_modo WHERE id_infraestructura_fisica = 1;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '08 PASA  : borrar una via (CASCADE borra sus modos sin disparar RR-21)'
BEGIN;
INSERT INTO infraestructura_fisica (id_infraestructura_fisica, codigo_via, tipo_via)
VALUES (900, 'CALLE-PRUEBA', 'calle');
INSERT INTO infraestructura_modo (id_infraestructura_fisica, modo_permitido) VALUES (900, 'a pie');
SET CONSTRAINTS ALL IMMEDIATE;
DELETE FROM infraestructura_fisica WHERE id_infraestructura_fisica = 900;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '== RR-23 =========================================================='
\echo '09 PASA  : parada nueva con un horario'
BEGIN;
INSERT INTO parada_transporte (id_parada_transporte, codigo_del_terminal, nombre_parada,
       modalidad_transporte, id_ubicacion_geografica, id_infraestructura_fisica)
VALUES (900, 'TERM-PRUEBA', 'Parada Prueba', 'autobús', 1, 1);
INSERT INTO funciona (id_parada_transporte, id_horario) VALUES (900, 1);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '10 FALLA [RR-23]: parada nueva sin horario'
BEGIN;
INSERT INTO parada_transporte (id_parada_transporte, codigo_del_terminal, nombre_parada,
       modalidad_transporte, id_ubicacion_geografica, id_infraestructura_fisica)
VALUES (900, 'TERM-PRUEBA', 'Parada Prueba', 'autobús', 1, 1);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '11 FALLA [RR-23]: quitar todos los horarios de la parada 1'
BEGIN;
DELETE FROM funciona WHERE id_parada_transporte = 1;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '== RR-25 =========================================================='
\echo '12 FALLA [RR-25]: activar la parada 16, cuya via 15 tiene cierre total'
BEGIN;
UPDATE parada_transporte SET estado_disponibilidad = 'activa' WHERE id_parada_transporte = 16;
ROLLBACK;

\echo '13 FALLA [RR-25]: registrar una parada activa sobre la via 15 (cierre total)'
BEGIN;
INSERT INTO parada_transporte (id_parada_transporte, codigo_del_terminal, nombre_parada,
       modalidad_transporte, id_ubicacion_geografica, id_infraestructura_fisica)
VALUES (900, 'TERM-PRUEBA', 'Parada Prueba', 'autobús', 1, 15);
ROLLBACK;

\echo '14 PASA  : la via 1 pasa a cierre total y sus paradas 1 y 2 pasan a en mantenimiento'
BEGIN;
UPDATE infraestructura_fisica SET estado_via = 'cierre total' WHERE id_infraestructura_fisica = 1;
SELECT id_parada_transporte, estado_disponibilidad
  FROM parada_transporte WHERE id_infraestructura_fisica = 1 ORDER BY 1;
ROLLBACK;

\echo '15 PASA  : una parada en mantenimiento sobre via cerrada se puede registrar'
BEGIN;
INSERT INTO parada_transporte (id_parada_transporte, codigo_del_terminal, nombre_parada,
       modalidad_transporte, estado_disponibilidad, id_ubicacion_geografica, id_infraestructura_fisica)
VALUES (900, 'TERM-PRUEBA', 'Parada Prueba', 'autobús', 'en mantenimiento', 1, 15);
INSERT INTO funciona (id_parada_transporte, id_horario) VALUES (900, 1);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '== RR-52 =========================================================='
\echo '16 FALLA [RR-52]: perfil sin actor'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave');
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '17 FALLA [RR-52]: el perfil 1 (visitante) tambien como administrador'
BEGIN;
INSERT INTO administrador (cedula_pasaporte, nombre, apellido, correo, id_perfil)
VALUES ('V-99999999', 'Ana', 'Prueba', 'ana@prueba.test', 1);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '18 FALLA [RR-52]: borrar un administrador dejando su perfil sin actor'
BEGIN;
DELETE FROM administrador WHERE id_administrador = 5;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '19 PASA  : borrar un administrador junto con su perfil'
BEGIN;
DELETE FROM administrador WHERE id_administrador = 5;
DELETE FROM perfil WHERE id_perfil = 85;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '== RR-69 =========================================================='
\echo '20 FALLA [RR-69]: administrador con la cedula de un visitante (escrita en minusculas)'
BEGIN;
INSERT INTO perfil (id_perfil, contrasena) VALUES (900, 'clave');
INSERT INTO administrador (cedula_pasaporte, nombre, apellido, correo, id_perfil)
VALUES ('v-18456723', 'Ana', 'Prueba', 'ana@prueba.test', 900);
ROLLBACK;

\echo '21 FALLA [RR-69]: cambiar la cedula de un visitante por la de un administrador'
BEGIN;
UPDATE visitante SET cedula_pasaporte = 'V-10333444' WHERE id_visitante = 1;
ROLLBACK;

\echo '== REQ-33 ========================================================='
\echo '22 PASA  : fn_registrar_administrador devuelve el id del nuevo administrador'
BEGIN;
SELECT fn_registrar_administrador('V-30111222', 'Carla', 'Prueba', 'carla@prueba.test', 'clave123') AS id_nuevo;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '23 FALLA [REQ-33]: correo con formato invalido'
BEGIN;
SELECT fn_registrar_administrador('V-30111222', 'Carla', 'Prueba', 'carla-sin-arroba', 'clave123');
ROLLBACK;

\echo '24 FALLA [RR-69]: registrar como administrador la cedula de un visitante'
BEGIN;
SELECT fn_registrar_administrador('V-18456723', 'Carla', 'Prueba', 'carla@prueba.test', 'clave123');
ROLLBACK;

\echo '25 FALLA [REQ-33]: registrar una cedula de administrador repetida'
BEGIN;
SELECT fn_registrar_administrador('V-10333444', 'Carla', 'Prueba', 'carla@prueba.test', 'clave123');
ROLLBACK;

\echo '26 PASA  : sp_actualizar_administrador cambia nombre y contrasena (el resto queda igual)'
BEGIN;
CALL sp_actualizar_administrador(3, p_nombre => 'Diego Alejandro', p_contrasena => 'nueva123');
SELECT a.nombre, a.apellido, a.correo, p.contrasena
  FROM administrador a JOIN perfil p USING (id_perfil) WHERE a.id_administrador = 3;
ROLLBACK;

\echo '27 FALLA [REQ-33]: modificar la cedula de un administrador'
BEGIN;
UPDATE administrador SET cedula_pasaporte = 'V-00000001' WHERE id_administrador = 3;
ROLLBACK;

\echo '28 FALLA [REQ-33]: un administrador intenta eliminar su propia cuenta'
BEGIN;
CALL sp_eliminar_administrador(3, 3);
ROLLBACK;

\echo '29 FALLA [REQ-33]: el ejecutor no es administrador'
BEGIN;
CALL sp_eliminar_administrador(3, 999);
ROLLBACK;

\echo '30 PASA  : el administrador 1 elimina al 5 (se borra tambien su perfil)'
BEGIN;
CALL sp_eliminar_administrador(5, 1);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT (SELECT COUNT(*) FROM administrador WHERE id_administrador = 5) AS admin_5,
       (SELECT COUNT(*) FROM perfil WHERE id_perfil = 85) AS perfil_85;
ROLLBACK;

\echo '== VA-03 integridad territorial ===================================='
\echo '31 FALLA [VA-03]: borrar la parroquia 14, que tiene hitos'
BEGIN;
DELETE FROM parroquia WHERE id_parroquia = 14;
ROLLBACK;

\echo '32 FALLA [VA-03]: sp_eliminar_municipio sobre el municipio 12, que tiene hitos'
BEGIN;
CALL sp_eliminar_municipio(12);
ROLLBACK;

\echo '33 PASA  : sp_eliminar_municipio sobre el municipio 3 (sin hitos ni referencias; su estado 2 conserva otro municipio)'
BEGIN;
CALL sp_eliminar_municipio(3);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '34 FALLA [RR-01]: sp_eliminar_municipio sobre el unico municipio del estado 21'
BEGIN;
CALL sp_eliminar_municipio(27);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '35 PASA  : sp_eliminar_estado borra un estado completo sin hitos'
BEGIN;
INSERT INTO estado (id_estado, nombre_estado) VALUES (900, 'Estado Prueba');
INSERT INTO municipio (id_municipio, id_estado, nombre_municipio) VALUES (900, 900, 'Municipio Prueba');
INSERT INTO parroquia (id_parroquia, id_municipio, nombre_parroquia) VALUES (900, 900, 'Parroquia Prueba');
SET CONSTRAINTS ALL DEFERRED;
CALL sp_eliminar_estado(900);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT COUNT(*) AS quedan FROM estado WHERE id_estado = 900;
ROLLBACK;

\echo '36 FALLA [VA-03]: sp_eliminar_estado sobre el estado 10, que tiene hitos'
BEGIN;
CALL sp_eliminar_estado(10);
ROLLBACK;
