-- =============================================================================
-- RutasVenezuela - Plataforma de Rutas Turisticas y Culturales de Venezuela
-- Script: diego_mirabal_seguridad.sql  (PostgreSQL)
-- Autor: Diego Mirabal
-- Contenido: SEGURIDAD LOGICA de los Modulos 1, 2, 3, 4, 9 y VA-03
--            Administrador de datos maestros (D-07, D-12): roles de grupo por
--            actor y privilegios de minimo privilegio sobre las 17 tablas,
--            secuencias, funciones y procedimientos a cargo de este integrante.
--
-- Orden de ejecucion: create.sql -> alter.sql -> insert.sql ->
--                     freddy_fernandez_triggers.sql -> gabriel_bracho_triggers.sql ->
--                     diego_mirabal_triggers.sql -> freddy_fernandez_seguridad.sql ->
--                     gabriel_bracho_seguridad.sql -> este script
--
-- Regla de negocio [VA-03]: solo un administrador puede crear, modificar o
-- eliminar estados, municipios, parroquias, puntos de anclaje de realidad
-- aumentada, vias, paradas de transporte, equipamiento urbano y entes publicos.
-- Todos los actores pueden consultarlos.
--
--   Rol               Datos maestros      perfil                administrador   se_despliega / usa
--                     (15 tablas)
--   ----------------  ------------------  --------------------  --------------  ------------------
--   rv_administrador  SELECT INS UPD DEL  SELECT(id_perfil)     SELECT INS      SELECT INS UPD DEL
--                                         INS UPD(contrasena)   UPD(nombre,
--                                         DEL                   apellido,correo)
--   rv_ente_publico   SELECT              SELECT(id_perfil)     -               SELECT
--   rv_visitante      SELECT              SELECT(id_perfil)     -               SELECT INS DEL (*)
--   rv_guia           SELECT              SELECT(id_perfil)     -               SELECT
--   rv_comercio       SELECT              SELECT(id_perfil)     -               SELECT
--   rv_app            SELECT INS UPD DEL  SELECT INS UPD DEL    igual que admin SELECT INS UPD DEL
--
--   Datos maestros: estado, municipio, parroquia, horario, punto_geoespacial,
--   ente_publico, competencia, infraestructura_fisica, infraestructura_modo,
--   parada_transporte, equipamiento_urbano, funciona y cercana.
--   (*) [REQ-08] El visitante crea rutas dinamicas (Gabriel le otorga INSERT en
--       ruta_turistica y conforma); por [RR-15] toda ruta se despliega sobre
--       al menos una via, asi que tambien inserta en se_despliega, y en usa
--       si elige paradas de transporte.
--
-- Decisiones de seguridad:
--   * perfil.contrasena solo la lee rv_app (inicio de sesion). Los demas roles
--     solo ven id_perfil (privilegio por columna).
--   * [REQ-33] La tabla administrador solo la ven los administradores y la
--     aplicacion. La cedula no se puede actualizar (privilegio por columna y
--     trigger trg_administrador_cedula_inmutable).
--   * Los triggers de RR-52 y RR-69 son SECURITY DEFINER: consultan
--     administrador aunque quien registra un visitante no tenga SELECT sobre
--     ella. Por eso se revoca EXECUTE a PUBLIC.
--   * Si la base esta en Supabase, sus roles anon y authenticated reciben por
--     defecto todos los privilegios sobre las tablas de public (API REST
--     publica). Al final del script se les revocan sobre los objetos de este
--     integrante; si esos roles no existen, el bloque no hace nada.
--
-- Los usuarios con LOGIN se crean aparte y se agregan al rol que corresponda,
-- sin escribir contrasenas en este script. Por ejemplo:
--   CREATE ROLE rutas_api LOGIN PASSWORD '...' IN ROLE rv_app;
--
-- Idempotente: se puede ejecutar varias veces. Si las funciones de
-- diego_mirabal_triggers.sql aun no existen, sus privilegios se omiten con un
-- NOTICE y basta con volver a ejecutar este script despues de cargarlas.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Roles de grupo por actor (los mismos de los otros integrantes)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    v_rol TEXT;
BEGIN
    FOREACH v_rol IN ARRAY ARRAY['rv_administrador', 'rv_ente_publico', 'rv_visitante',
                                 'rv_guia', 'rv_comercio', 'rv_app']
    LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_rol) THEN
            EXECUTE format('CREATE ROLE %I NOLOGIN', v_rol);
        END IF;
    END LOOP;
END;
$$;


-- -----------------------------------------------------------------------------
-- 2. Se parte de cero: nadie tiene privilegios por ser PUBLIC
-- -----------------------------------------------------------------------------
REVOKE ALL ON TABLE
    estado,
    municipio,
    parroquia,
    horario,
    punto_geoespacial,
    perfil,
    ente_publico,
    competencia,
    administrador,
    infraestructura_fisica,
    infraestructura_modo,
    se_despliega,
    parada_transporte,
    equipamiento_urbano,
    funciona,
    usa,
    cercana
FROM PUBLIC;


-- -----------------------------------------------------------------------------
-- 3. Datos maestros: lectura para todos, escritura solo administrador y API
-- -----------------------------------------------------------------------------
GRANT SELECT ON TABLE
    estado,
    municipio,
    parroquia,
    horario,
    punto_geoespacial,
    ente_publico,
    competencia,
    infraestructura_fisica,
    infraestructura_modo,
    se_despliega,
    parada_transporte,
    equipamiento_urbano,
    funciona,
    usa,
    cercana
TO rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

GRANT INSERT, UPDATE, DELETE ON TABLE
    estado,
    municipio,
    parroquia,
    horario,
    punto_geoespacial,
    ente_publico,
    competencia,
    infraestructura_fisica,
    infraestructura_modo,
    se_despliega,
    parada_transporte,
    equipamiento_urbano,
    funciona,
    usa,
    cercana
TO rv_administrador, rv_app;

-- [REQ-08] [RR-15] Rutas dinamicas del visitante: asigna (y quita) vias y
-- paradas a su ruta. Sin UPDATE: para cambiar una via se borra y se inserta.
GRANT INSERT, DELETE ON TABLE se_despliega, usa
    TO rv_visitante;


-- -----------------------------------------------------------------------------
-- 4. Perfil: la contrasena solo la lee la aplicacion
-- -----------------------------------------------------------------------------
-- Todos ven el identificador (lo usan para relacionar actores y credenciales).
GRANT SELECT (id_perfil) ON TABLE perfil
    TO rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio;

-- La aplicacion autentica (lee la contrasena) y registra cuentas de todos los actores.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE perfil
    TO rv_app;

-- [REQ-33] El administrador crea, cambia la contrasena y elimina cuentas de
-- administradores, pero nunca lee contrasenas.
GRANT INSERT, DELETE ON TABLE perfil
    TO rv_administrador;
GRANT UPDATE (contrasena) ON TABLE perfil
    TO rv_administrador;


-- -----------------------------------------------------------------------------
-- 5. Administrador [REQ-33]: solo los administradores y la aplicacion
-- -----------------------------------------------------------------------------
-- La baja se canaliza por sp_eliminar_administrador. Revoca tambien el permiso
-- si una version anterior del script ya fue instalada.
REVOKE DELETE ON TABLE administrador FROM rv_administrador, rv_app;
GRANT SELECT, INSERT ON TABLE administrador
    TO rv_administrador, rv_app;

-- La cedula o pasaporte es el identificador y no se modifica.
GRANT UPDATE (nombre, apellido, correo) ON TABLE administrador
    TO rv_administrador, rv_app;


-- -----------------------------------------------------------------------------
-- 6. Secuencias: USAGE (nextval) solo para quien inserta
-- -----------------------------------------------------------------------------
REVOKE ALL ON SEQUENCE
    seq_estado,
    seq_municipio,
    seq_parroquia,
    seq_horario,
    seq_punto_geoespacial,
    seq_perfil,
    seq_ente_publico,
    seq_competencia,
    seq_administrador,
    seq_infraestructura_fisica,
    seq_infraestructura_modo,
    seq_se_despliega,
    seq_parada_transporte,
    seq_equipamiento_urbano,
    seq_funciona,
    seq_usa,
    seq_cercana
FROM PUBLIC;

GRANT USAGE ON SEQUENCE
    seq_estado,
    seq_municipio,
    seq_parroquia,
    seq_horario,
    seq_punto_geoespacial,
    seq_perfil,
    seq_ente_publico,
    seq_competencia,
    seq_administrador,
    seq_infraestructura_fisica,
    seq_infraestructura_modo,
    seq_se_despliega,
    seq_parada_transporte,
    seq_equipamiento_urbano,
    seq_funciona,
    seq_usa,
    seq_cercana
TO rv_administrador, rv_app;

GRANT USAGE ON SEQUENCE seq_se_despliega, seq_usa
    TO rv_visitante;


-- -----------------------------------------------------------------------------
-- 7. Funciones y procedimientos de diego_mirabal_triggers.sql
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    v_fn TEXT;
BEGIN
    -- Funciones de trigger y auxiliares: nadie las invoca directamente.
    -- (PostgreSQL solo exige EXECUTE al crear el trigger, no al dispararlo.)
    FOREACH v_fn IN ARRAY ARRAY[
        'fn_validar_estado_con_municipio()',
        'fn_validar_via_con_modo()',
        'fn_validar_parada_con_horario()',
        'fn_validar_parada_via_operativa()',
        'fn_via_cierre_total_paradas()',
        'fn_perfil_cantidad_actores(numeric)',
        'fn_validar_perfil_un_actor()',
        'fn_validar_cedula_admin_visitante()',
        'fn_administrador_cedula_inmutable()',
        'fn_validar_territorio_sin_hitos()'
    ]
    LOOP
        IF to_regprocedure(v_fn) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_fn);
        ELSE
            RAISE NOTICE 'Seguridad DM: % no existe; ejecute diego_mirabal_triggers.sql y repita este script', v_fn;
        END IF;
    END LOOP;

    -- [REQ-33] y [VA-03]: solo el administrador y la aplicacion.
    FOREACH v_fn IN ARRAY ARRAY[
        'fn_validar_datos_administrador(character varying, character varying, character varying)',
        'fn_registrar_administrador(character varying, character varying, character varying, character varying, character varying)',
        'sp_actualizar_administrador(numeric, character varying, character varying, character varying, character varying)',
        'sp_eliminar_administrador(numeric, numeric)',
        'sp_eliminar_municipio(numeric)',
        'sp_eliminar_estado(numeric)'
    ]
    LOOP
        IF to_regprocedure(v_fn) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON ROUTINE %s FROM PUBLIC', v_fn);
            EXECUTE format('GRANT EXECUTE ON ROUTINE %s TO rv_administrador, rv_app', v_fn);
        ELSE
            RAISE NOTICE 'Seguridad DM: % no existe; ejecute diego_mirabal_triggers.sql y repita este script', v_fn;
        END IF;
    END LOOP;
END;
$$;


-- -----------------------------------------------------------------------------
-- 8. Supabase: quitar los privilegios por defecto de anon y authenticated
--    sobre los objetos de este integrante (la aplicacion entra con rv_app).
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    v_rol TEXT;
    v_fn  TEXT;
BEGIN
    FOREACH v_rol IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_rol) THEN
            EXECUTE format(
                'REVOKE ALL ON TABLE estado, municipio, parroquia, horario, punto_geoespacial, '
                'perfil, ente_publico, competencia, administrador, infraestructura_fisica, '
                'infraestructura_modo, se_despliega, parada_transporte, equipamiento_urbano, '
                'funciona, usa, cercana FROM %I', v_rol);
            EXECUTE format(
                'REVOKE ALL ON SEQUENCE seq_estado, seq_municipio, seq_parroquia, seq_horario, '
                'seq_punto_geoespacial, seq_perfil, seq_ente_publico, seq_competencia, '
                'seq_administrador, seq_infraestructura_fisica, seq_infraestructura_modo, '
                'seq_se_despliega, seq_parada_transporte, seq_equipamiento_urbano, '
                'seq_funciona, seq_usa, seq_cercana FROM %I', v_rol);
            -- Supabase tambien les da EXECUTE sobre las funciones nuevas (RPC).
            FOR v_fn IN
                SELECT p.oid::regprocedure::text
                  FROM pg_proc p
                  JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public'
                   AND p.proname IN ('fn_validar_estado_con_municipio', 'fn_validar_via_con_modo',
                                     'fn_validar_parada_con_horario', 'fn_validar_parada_via_operativa',
                                     'fn_via_cierre_total_paradas', 'fn_perfil_cantidad_actores',
                                     'fn_validar_perfil_un_actor', 'fn_validar_cedula_admin_visitante',
                                     'fn_administrador_cedula_inmutable', 'fn_validar_territorio_sin_hitos',
                                     'fn_validar_datos_administrador', 'fn_registrar_administrador',
                                     'sp_actualizar_administrador', 'sp_eliminar_administrador',
                                     'sp_eliminar_municipio', 'sp_eliminar_estado')
            LOOP
                EXECUTE format('REVOKE ALL ON ROUTINE %s FROM %I', v_fn, v_rol);
            END LOOP;
            RAISE NOTICE 'Seguridad DM: privilegios revocados a % (Supabase)', v_rol;
        END IF;
    END LOOP;
END;
$$;
