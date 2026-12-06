-- =============================================================================
-- Pruebas de freddy_fernandez_triggers.sql  (Autor: Freddy Fernandez)
-- Ejecutar sobre una base cargada con create, alter, insert y los scripts de
-- triggers. Cada caso corre en su propia transaccion y termina en ROLLBACK,
-- asi que no cambia los datos. SET CONSTRAINTS ALL IMMEDIATE fuerza a que los
-- triggers diferidos se evaluen antes del ROLLBACK.
--   psql -d <base> -f pruebas_freddy_fernandez_triggers.sql
-- Cada caso indica si debe PASAR o FALLAR y con que regla.
-- =============================================================================
\set ON_ERROR_STOP 0
\set VERBOSITY terse

\echo '== VA-02: RR-08, RR-11, RR-12, RR-13 y vigencia ====================='
\echo '01 PASA  : cronograma nuevo con al menos una actividad en la misma transaccion [RR-08]'
BEGIN;
INSERT INTO cronograma (id_cronograma, id_hito, nombre_cronograma, fecha_inicio, fecha_fin, estado_cronograma)
VALUES (900, 1, 'Temporada Prueba 2027', '2027-01-01 00:00:00', '2027-01-31 23:59:00', 'Activo');
INSERT INTO actividad (id_actividad, id_cronograma, nombre_actividad, fecha_act, tipo_act, hora_inicio, hora_fin, cupo_maximo, costo_entrada, estado_actividad)
VALUES (900, 900, 'Recorrido Inaugural', '2027-01-10 00:00:00', 'visita guiada', '09:00:00', '11:00:00', 20, 0, 'Activa');
SET CONSTRAINTS ALL IMMEDIATE;
SELECT id_cronograma, nombre_cronograma FROM cronograma WHERE id_cronograma = 900;
ROLLBACK;

\echo '02 FALLA [RR-08]: cronograma nuevo sin actividades'
BEGIN;
INSERT INTO cronograma (id_cronograma, id_hito, nombre_cronograma, fecha_inicio, fecha_fin, estado_cronograma)
VALUES (900, 1, 'Cronograma Vacio', '2027-01-01 00:00:00', '2027-01-31 23:59:00', 'Activo');
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '03 FALLA [RR-08]: borrar la unica actividad restante de un cronograma'
BEGIN;
INSERT INTO cronograma (id_cronograma, id_hito, nombre_cronograma, fecha_inicio, fecha_fin, estado_cronograma)
VALUES (900, 1, 'Cronograma Unica Act', '2027-01-01 00:00:00', '2027-01-31 23:59:00', 'Activo');
INSERT INTO actividad (id_actividad, id_cronograma, nombre_actividad, fecha_act, tipo_act, hora_inicio, hora_fin, estado_actividad)
VALUES (900, 900, 'Actividad Unica', '2027-01-10 00:00:00', 'taller', '10:00:00', '12:00:00', 'Activa');
SET CONSTRAINTS ALL IMMEDIATE;
DELETE FROM actividad WHERE id_actividad = 900;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '04 PASA  : borrar un cronograma completo (ON DELETE CASCADE borra actividades sin disparar RR-08)'
BEGIN;
INSERT INTO cronograma (id_cronograma, id_hito, nombre_cronograma, fecha_inicio, fecha_fin, estado_cronograma)
VALUES (900, 1, 'Cronograma Borrable', '2027-01-01 00:00:00', '2027-01-31 23:59:00', 'Activo');
INSERT INTO actividad (id_actividad, id_cronograma, nombre_actividad, fecha_act, tipo_act, hora_inicio, hora_fin, estado_actividad)
VALUES (900, 900, 'Actividad Borrable', '2027-01-10 00:00:00', 'taller', '10:00:00', '12:00:00', 'Activa');
SET CONSTRAINTS ALL IMMEDIATE;
DELETE FROM cronograma WHERE id_cronograma = 900;
SET CONSTRAINTS ALL IMMEDIATE;
SELECT COUNT(*) AS quedan_cronogramas FROM cronograma WHERE id_cronograma = 900;
ROLLBACK;

\echo '05 FALLA [RR-11]: actividad con fecha fuera del rango del cronograma 2'
BEGIN;
INSERT INTO actividad (id_actividad, id_cronograma, nombre_actividad, fecha_act, tipo_act, hora_inicio, hora_fin, estado_actividad)
VALUES (900, 2, 'Actividad Fuera de Rango', '2027-01-05 00:00:00', 'charla', '10:00:00', '12:00:00', 'Activa');
ROLLBACK;

\echo '06 FALLA [RR-11]: reducir el periodo del cronograma 2 dejando actividades fuera'
BEGIN;
UPDATE cronograma
   SET fecha_fin = '2026-12-05 23:59:00'
 WHERE id_cronograma = 2;
ROLLBACK;

\echo '07 FALLA [RR-13]: insertar actividad Activa en el cronograma 1 (Finalizado)'
BEGIN;
INSERT INTO actividad (id_actividad, id_cronograma, nombre_actividad, fecha_act, tipo_act, hora_inicio, hora_fin, estado_actividad)
VALUES (900, 1, 'Actividad en Finalizado', '2026-07-22 00:00:00', 'taller', '10:00:00', '12:00:00', 'Activa');
ROLLBACK;

\echo '08 FALLA [RR-12]: insertar actividad Activa en hito 12 (clausurado temporalmente, cronograma 13)'
BEGIN;
INSERT INTO actividad (id_actividad, id_cronograma, nombre_actividad, fecha_act, tipo_act, hora_inicio, hora_fin, estado_actividad)
VALUES (900, 13, 'Actividad Hito Clausurado', '2026-11-20 00:00:00', 'charla', '10:00:00', '12:00:00', 'Activa');
ROLLBACK;

\echo '09 PASA  : finalizar cronograma 2 pasa sus actividades Activa (3 y 4) a Finalizada [RR-13]'
BEGIN;
UPDATE cronograma SET estado_cronograma = 'Finalizado' WHERE id_cronograma = 2;
SELECT id_actividad, estado_actividad FROM actividad WHERE id_cronograma = 2 ORDER BY id_actividad;
ROLLBACK;

\echo '10 PASA  : clausurar hito 1 pasa las actividades Activa del cronograma 2 a Cancelada [RR-12]'
BEGIN;
UPDATE hito SET estado_operativo = 'clausurado temporalmente' WHERE id_hito = 1;
SELECT id_actividad, estado_actividad FROM actividad WHERE id_cronograma = 2 ORDER BY id_actividad;
ROLLBACK;

\echo '11 PASA  : fn_finalizar_cronogramas_vencidos() finaliza cronogramas vencidos y sus actividades'
BEGIN;
INSERT INTO cronograma (id_cronograma, id_hito, nombre_cronograma, fecha_inicio, fecha_fin, estado_cronograma)
VALUES (900, 1, 'Cronograma Vencido Prueba', '2025-01-01 00:00:00', '2025-01-31 23:59:00', 'Activo');
INSERT INTO actividad (id_actividad, id_cronograma, nombre_actividad, fecha_act, tipo_act, hora_inicio, hora_fin, estado_actividad)
VALUES (900, 900, 'Actividad Vencida', '2025-01-15 00:00:00', 'charla', '10:00:00', '11:00:00', 'Activa');
SET CONSTRAINTS ALL IMMEDIATE;
SELECT fn_finalizar_cronogramas_vencidos() AS finalizados;
SELECT c.estado_cronograma, a.estado_actividad
  FROM cronograma c
  JOIN actividad a USING (id_cronograma)
 WHERE c.id_cronograma = 900;
ROLLBACK;

\echo '== Feature 07: Guias y Comercios (D-31) ============================='
\echo '12 FALLA [D-31]: modificar rtn del guia 1 (inmutable)'
BEGIN;
UPDATE guia SET rtn = 'RTN-99999' WHERE id_guia = 1;
ROLLBACK;

\echo '13 FALLA [D-31]: modificar codigo_licencia del guia 1 (inmutable)'
BEGIN;
UPDATE guia SET codigo_licencia = 'LIC-OTRO-999' WHERE id_guia = 1;
ROLLBACK;

\echo '14 PASA  : actualizar tarifa_horaria del guia 1 sin tocar claves naturales'
BEGIN;
UPDATE guia SET tarifa_horaria = 22.50 WHERE id_guia = 1;
SELECT id_guia, rtn, tarifa_horaria FROM guia WHERE id_guia = 1;
ROLLBACK;

\echo '15 FALLA [D-31]: modificar rif del comercio 1 (inmutable)'
BEGIN;
UPDATE comercio SET rif = 'J-99999999-9' WHERE id_comercio = 1;
ROLLBACK;

\echo '16 PASA  : actualizar aforo del comercio 1 sin modificar rif'
BEGIN;
UPDATE comercio SET aforo = 95 WHERE id_comercio = 1;
SELECT id_comercio, rif, aforo FROM comercio WHERE id_comercio = 1;
ROLLBACK;

\echo '17 PASA  : adscribir guia 1 (trabaja en mun 12) a ruta fija 3 (mun 12) en sirve'
BEGIN;
INSERT INTO sirve (id_sirve, id_guia, id_ruta_turistica) VALUES (900, 1, 3);
SELECT id_guia, id_ruta_turistica FROM sirve WHERE id_sirve = 900;
ROLLBACK;

\echo '18 FALLA [D-31]: adscribir guia 1 a ruta dinamica 13 (id_visitante_creador = 1)'
BEGIN;
INSERT INTO sirve (id_sirve, id_guia, id_ruta_turistica) VALUES (900, 1, 13);
ROLLBACK;

\echo '19 FALLA [D-31]: adscribir guia 1 a ruta fija 6 (mun 17, fuera de trabaja)'
BEGIN;
INSERT INTO sirve (id_sirve, id_guia, id_ruta_turistica) VALUES (900, 1, 6);
ROLLBACK;

\echo '20 FALLA [D-31]: quitar municipio 12 de trabaja del guia 1 mientras conserva rutas en sirve'
BEGIN;
DELETE FROM trabaja WHERE id_guia = 1 AND id_municipio = 12;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '21 PASA  : reemplazar trabaja del guia 1 (DELETE + re-INSERT mun 12) en la misma transaccion'
BEGIN;
DELETE FROM trabaja WHERE id_guia = 1 AND id_municipio = 12;
INSERT INTO trabaja (id_trabaja, id_guia, id_municipio) VALUES (900, 1, 12);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT COUNT(*) AS trabaja_mun_12 FROM trabaja WHERE id_guia = 1 AND id_municipio = 12;
ROLLBACK;

\echo '== Modulo 5: Experiencias Turisticas Promocionales (RR-28, RR-29) ==='
\echo '22 PASA  : experiencia nueva con al menos un hito en incluye [RR-28]'
BEGIN;
INSERT INTO experiencia_turistica (id_experiencia_turistica, titulo, fecha_activacion, precio_total, cupo_maximo_por_grupo, porcentaje_descuento, fecha_vencimiento, id_ruta_turistica, id_guia, id_comercio)
VALUES (900, 'Experiencia Prueba RR28', '2027-01-01 00:00:00', 50, 10, 10, '2027-02-01 23:59:00', 1, 1, 1);
INSERT INTO incluye (id_incluye, id_experiencia_turistica, id_hito) VALUES (900, 900, 1);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT id_experiencia_turistica, titulo FROM experiencia_turistica WHERE id_experiencia_turistica = 900;
ROLLBACK;

\echo '23 FALLA [RR-28]: experiencia nueva sin hitos en incluye'
BEGIN;
INSERT INTO experiencia_turistica (id_experiencia_turistica, titulo, fecha_activacion, precio_total, cupo_maximo_por_grupo, porcentaje_descuento, fecha_vencimiento, id_ruta_turistica, id_guia, id_comercio)
VALUES (900, 'Experiencia Sin Hitos', '2027-01-01 00:00:00', 50, 10, 10, '2027-02-01 23:59:00', 1, 1, 1);
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '24 FALLA [RR-28]: eliminar todos los hitos incluidos de la experiencia 1'
BEGIN;
DELETE FROM incluye WHERE id_experiencia_turistica = 1;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;

\echo '25 PASA  : eliminar experiencia nueva quitando primero incluye y luego experiencia_turistica'
BEGIN;
INSERT INTO experiencia_turistica (id_experiencia_turistica, titulo, fecha_activacion, precio_total, cupo_maximo_por_grupo, porcentaje_descuento, fecha_vencimiento, id_ruta_turistica, id_guia, id_comercio)
VALUES (900, 'Experiencia Borrable', '2027-01-01 00:00:00', 50, 10, 10, '2027-02-01 23:59:00', 1, 1, 1);
INSERT INTO incluye (id_incluye, id_experiencia_turistica, id_hito) VALUES (900, 900, 1);
SET CONSTRAINTS ALL DEFERRED;
DELETE FROM incluye WHERE id_experiencia_turistica = 900;
DELETE FROM experiencia_turistica WHERE id_experiencia_turistica = 900;
SET CONSTRAINTS ALL IMMEDIATE;
SELECT COUNT(*) AS quedan_exp FROM experiencia_turistica WHERE id_experiencia_turistica = 900;
ROLLBACK;

\echo '26 FALLA [RR-29]: precio_total negativo en experiencia_turistica'
BEGIN;
INSERT INTO experiencia_turistica (id_experiencia_turistica, titulo, fecha_activacion, precio_total, cupo_maximo_por_grupo, porcentaje_descuento, fecha_vencimiento, id_ruta_turistica, id_guia, id_comercio)
VALUES (900, 'Experiencia Precio Negativo', '2027-01-01 00:00:00', -10, 10, 10, '2027-02-01 23:59:00', 1, 1, 1);
ROLLBACK;

\echo '== Modulo 7: Incidencias en Ruta (RR-42..RR-45, D-33) =============='
\echo '27 FALLA [RR-43]: reporte generado por perfil de administrador (81)'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '10:00:00', 'Prueba admin no permitido', 'preliminar', 'bajo', 81, 1);
ROLLBACK;

\echo '28 FALLA [RR-43]: reporte generado por perfil de comercio (41)'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '10:00:00', 'Prueba comercio no permitido', 'preliminar', 'bajo', 41, 1);
ROLLBACK;

\echo '29 PASA  : visitante (perfil 1) registra reporte preliminar sin ente verificador'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '10:00:00', 'Luminaria apagada en plaza', 'preliminar', 'bajo', 1, 1);
SELECT id_reporte_ruta, estado_operativo FROM reporte_ruta WHERE id_reporte_ruta = 900;
ROLLBACK;

\echo '30 FALLA [RR-44]: reporte de visitante en estado activo sin ente verificador'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, fecha_resolucion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '10:00:00', CURRENT_TIMESTAMP + INTERVAL '5 days', 'Activo sin verificador', 'activo', 'medio', 1, 1);
ROLLBACK;

\echo '31 PASA  : ente publico (perfil 61) crea reporte directamente en estado activo vigente'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, fecha_resolucion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito, id_ente_verifica)
VALUES (900, 900, LOCALTIMESTAMP, '10:00:00', CURRENT_TIMESTAMP + INTERVAL '10 days', 'Cierre preventivo por mantenimiento', 'activo', 'medio', 61, 1, 1);
SELECT id_reporte_ruta, estado_operativo, id_ente_verifica FROM reporte_ruta WHERE id_reporte_ruta = 900;
ROLLBACK;

\echo '32 FALLA [RR-44]: ente publico inserta reporte preliminar con id_ente_verifica asignado'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito, id_ente_verifica)
VALUES (900, 900, LOCALTIMESTAMP, '10:00:00', 'Preliminar inconsistente', 'preliminar', 'bajo', 61, 1, 1);
ROLLBACK;

\echo '33 FALLA [RR-42]: reporte activo con fecha de resolucion vencida (< CURRENT_DATE)'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, fecha_resolucion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito, id_ente_verifica)
VALUES (900, 900, CURRENT_TIMESTAMP - INTERVAL '10 days', '10:00:00', CURRENT_TIMESTAMP - INTERVAL '2 days', 'Reporte vencido al nacer', 'activo', 'medio', 61, 1, 1);
ROLLBACK;

\echo '34 PASA  : prorrogar reporte activo 3 (vencido) con nueva fecha_prorroga >= CURRENT_DATE [RR-42]'
BEGIN;
UPDATE reporte_ruta
   SET fecha_prorroga = CURRENT_TIMESTAMP + INTERVAL '15 days',
       justificacion_prorroga = 'Se extiende plazo por condiciones climaticas.'
 WHERE id_reporte_ruta = 3;
SELECT id_reporte_ruta, fecha_prorroga IS NOT NULL AS prorrogado FROM reporte_ruta WHERE id_reporte_ruta = 3;
ROLLBACK;

\echo '35 FALLA [RR-45]: intentar reabrir o modificar reporte resuelto (reporte 1)'
BEGIN;
UPDATE reporte_ruta
   SET estado_operativo = 'activo',
       id_ente_cierra = NULL,
       fecha_resolucion = CURRENT_TIMESTAMP + INTERVAL '5 days'
 WHERE id_reporte_ruta = 1;
ROLLBACK;

\echo '36 FALLA [RR-43]: intentar cambiar id_perfil_genera de un reporte existente'
BEGIN;
UPDATE reporte_ruta SET id_perfil_genera = 2 WHERE id_reporte_ruta = 9;
ROLLBACK;

\echo '37 FALLA [RR-44]: intentar devolver un reporte activo (reporte 6) a preliminar'
BEGIN;
UPDATE reporte_ruta
   SET estado_operativo = 'preliminar',
       id_ente_verifica = NULL
 WHERE id_reporte_ruta = 6;
ROLLBACK;

\echo '== Procedimientos almacenados (sp_*) ================================='
\echo '38 PASA  : sp_finalizar_cronograma(2) finaliza cronograma 2 y actividades 3 y 4 [RR-13]'
BEGIN;
CALL sp_finalizar_cronograma(2);
SELECT c.estado_cronograma, a.id_actividad, a.estado_actividad
  FROM cronograma c
  JOIN actividad a USING (id_cronograma)
 WHERE c.id_cronograma = 2
 ORDER BY a.id_actividad;
ROLLBACK;

\echo '39 FALLA [RR-13]: sp_finalizar_cronograma(1) rechaza cronograma ya Finalizado'
BEGIN;
CALL sp_finalizar_cronograma(1);
ROLLBACK;

\echo '40 PASA  : sp_cancelar_actividad(3) pasa actividad 3 de Activa a Cancelada'
BEGIN;
CALL sp_cancelar_actividad(3);
SELECT id_actividad, estado_actividad FROM actividad WHERE id_actividad = 3;
ROLLBACK;

\echo '41 FALLA [VA-02]: sp_cancelar_actividad(1) rechaza actividad ya Finalizada'
BEGIN;
CALL sp_cancelar_actividad(1);
ROLLBACK;

\echo '42 PASA  : sp_verificar_incidencia activa reporte preliminar 900 con severidad medio [RR-44]'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '09:00:00', 'Reporte preliminar de prueba.', 'preliminar', 'bajo', 1, 1);
CALL sp_verificar_incidencia(900, 6, (CURRENT_TIMESTAMP + INTERVAL '12 days')::timestamp, 'medio');
SELECT id_reporte_ruta, estado_operativo, nivel_severidad, id_ente_verifica
  FROM reporte_ruta
 WHERE id_reporte_ruta = 900;
ROLLBACK;

\echo '43 FALLA [RR-44]: sp_verificar_incidencia rechaza reporte ya activo (6)'
BEGIN;
CALL sp_verificar_incidencia(6, 9, (CURRENT_TIMESTAMP + INTERVAL '12 days')::timestamp, 'crítico');
ROLLBACK;

\echo '44 PASA  : sp_prorrogar_incidencia extiende reporte activo 6 [RR-41/RR-42]'
BEGIN;
CALL sp_prorrogar_incidencia(6, TIMESTAMP '2027-06-30 23:59:00', 'Ampliacion por restauracion especializada.');
SELECT id_reporte_ruta, fecha_prorroga, justificacion_prorroga FROM reporte_ruta WHERE id_reporte_ruta = 6;
ROLLBACK;

\echo '45 FALLA [RR-41]: sp_prorrogar_incidencia rechaza justificacion vacia'
BEGIN;
CALL sp_prorrogar_incidencia(6, TIMESTAMP '2027-06-30 23:59:00', '   ');
ROLLBACK;

\echo '46 PASA  : sp_cerrar_incidencia cierra reporte preliminar 900 completando verificador [RR-45]'
BEGIN;
INSERT INTO reporte_ruta (id_reporte_ruta, numero_reporte, fecha_deteccion, hora_deteccion, narrativa_evento, estado_operativo, nivel_severidad, id_perfil_genera, id_hito)
VALUES (900, 900, LOCALTIMESTAMP, '09:00:00', 'Reporte preliminar para cierre.', 'preliminar', 'bajo', 1, 1);
CALL sp_cerrar_incidencia(900, 6);
SELECT id_reporte_ruta, estado_operativo, id_ente_verifica, id_ente_cierra
  FROM reporte_ruta
 WHERE id_reporte_ruta = 900;
ROLLBACK;

\echo '47 FALLA [RR-45]: sp_cerrar_incidencia rechaza reporte ya resuelto (1)'
BEGIN;
CALL sp_cerrar_incidencia(1, 14);
ROLLBACK;
