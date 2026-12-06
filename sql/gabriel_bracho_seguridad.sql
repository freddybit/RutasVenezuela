-- =============================================================================
-- RutasVenezuela - Plataforma de Rutas Turisticas y Culturales de Venezuela
-- Script: gabriel_bracho_seguridad.sql  (PostgreSQL)
-- Autor: Gabriel Bracho
-- Contenido: SEGURIDAD LOGICA de los Modulos 1, 3, 6, 8, 9 y VA-01
--            (D-07, D-12): roles de grupo por actor y privilegios de minimo
--            privilegio sobre las 16 tablas, secuencias y funciones a cargo de
--            este integrante.
--
-- Orden de ejecucion: create.sql -> alter.sql -> insert.sql ->
--                     freddy_fernandez_triggers.sql -> gabriel_bracho_triggers.sql ->
--                     freddy_fernandez_seguridad.sql -> este script
--
-- Roles de grupo (NOLOGIN) por actor de la plataforma:
--
--   Rol               Catalogos maestros   Operacion turista    Validacion pase
--                     (hito, ruta fija,    (recorrido, paso,    (credencial_digital)
--                      rango, insignia)     evaluacion, fav)
--   ----------------  -------------------  -------------------  --------------------
--   rv_administrador  SELECT INS UPD DEL   SELECT INS UPD DEL   SELECT INS UPD DEL
--   rv_ente_publico   SELECT (+UPD hito)   SELECT (+UPD paso)   SELECT
--   rv_visitante      SELECT (+ruta din.)  SELECT INS UPD*      SELECT INS UPD
--   rv_guia           SELECT               SELECT               SELECT (+UPD canje)
--   rv_comercio       SELECT               SELECT               SELECT (+UPD canje)
--   rv_app            SELECT INS UPD DEL   SELECT INS UPD DEL   SELECT INS UPD DEL
--
--   (*) En paso el visitante solo tiene INSERT (registro inmutable [REQ-20]);
--       solo el ente publico y el administrador pueden marcar validado = FALSE.
--       En ruta_favorita y conforma (paradas de ruta dinamica) tiene DELETE
--       fisico; en visitante, ruta_turistica, credencial_digital y
--       evaluacion_experiencia solo tiene UPDATE (borrado logico).
--
-- Dependencias cruzadas entre integrantes:
--   - Al actualizar hito.estado_operativo, el trigger fn_hito_cancelar_actividades()
--     de VA-02 requiere UPDATE sobre actividad (otorgado en freddy_fernandez_seguridad.sql).
--   - Los triggers de gabriel_bracho_triggers.sql consultan en modo lectura
--     se_despliega, experiencia_turistica, horario, guia y comercio; sus
--     respectivos autores otorgan SELECT a estos roles en sus scripts de seguridad.
--
-- Idempotente: se puede ejecutar varias veces sin errores.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Roles de grupo por actor (idempotente con el resto del equipo)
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
-- 2. Revocacion previa a PUBLIC y roles del equipo sobre las 16 tablas
--    (Garantiza idempotencia limpia de privilegios a nivel de columna y
--     sin TRUNCATE, REFERENCES ni TRIGGER para ningun rol de aplicacion)
-- -----------------------------------------------------------------------------
REVOKE ALL ON TABLE
    ubicacion_geografica,
    hito,
    hito_categoria,
    cuenta_con,
    ruta_turistica,
    conforma,
    credencial_digital,
    recorrido,
    paso,
    evaluacion_experiencia,
    visitante,
    rango_explorador,
    pasaporte_turistico,
    insignia_turistica,
    logro,
    ruta_favorita
FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

-- -----------------------------------------------------------------------------
-- 3. Privilegios sobre tablas por actor (Principio de Minimo Privilegio)
-- -----------------------------------------------------------------------------

-- 3.1 Lectura de catalogos e informacion publica/operativa
GRANT SELECT ON TABLE
    ubicacion_geografica,
    hito,
    hito_categoria,
    cuenta_con,
    ruta_turistica,
    conforma,
    credencial_digital,
    recorrido,
    paso,
    evaluacion_experiencia,
    rango_explorador,
    pasaporte_turistico,
    insignia_turistica,
    logro,
    ruta_favorita
TO rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

-- Lectura completa de visitante (incluye datos medicos de emergencia) solo para
-- roles autorizados; guias y comercios solo consultan columnas no medicas.
GRANT SELECT ON TABLE visitante
    TO rv_administrador, rv_ente_publico, rv_visitante, rv_app;

GRANT SELECT (
    id_visitante,
    cedula_pasaporte,
    nombres,
    apellidos,
    pais_origen,
    idioma_nativo,
    especificaciones_accesibilidad,
    estado_cuenta,
    id_perfil
) ON TABLE visitante
    TO rv_guia, rv_comercio;

-- 3.2 Administrador y API (rv_app): control DML completo sobre las 16 tablas
GRANT INSERT, UPDATE, DELETE ON TABLE
    ubicacion_geografica,
    hito,
    hito_categoria,
    cuenta_con,
    ruta_turistica,
    conforma,
    credencial_digital,
    recorrido,
    paso,
    evaluacion_experiencia,
    visitante,
    rango_explorador,
    pasaporte_turistico,
    insignia_turistica,
    logro,
    ruta_favorita
TO rv_administrador, rv_app;

-- 3.3 Ente Publico Patrimonial (privilegios por columna):
--     - Actualizacion de estado operativo de hitos (dispara VA-02)
--     - Auditoria antifraude de sellos presenciales (paso.validado = FALSE)
GRANT UPDATE (estado_operativo) ON TABLE hito
    TO rv_ente_publico;

GRANT UPDATE (validado) ON TABLE paso
    TO rv_ente_publico;

-- 3.4 Visitante / Turista:
--     - Registro de ficha, rutas dinamicas, credenciales, recorridos y evaluaciones
--     - Actualizacion por columna sobre visitante, credencial_digital y evaluacion_experiencia
--     - Sin privilegios directos sobre pasaporte_turistico ni logro (triggers SECURITY DEFINER)
GRANT INSERT ON TABLE
    visitante,
    ruta_turistica,
    conforma,
    credencial_digital,
    recorrido,
    evaluacion_experiencia,
    paso,
    ruta_favorita
TO rv_visitante;

GRANT UPDATE ON TABLE
    ruta_turistica,
    conforma,
    recorrido
TO rv_visitante;

GRANT UPDATE (
    telefono_emergencia,
    idioma_nativo,
    pais_origen,
    especificaciones_accesibilidad,
    estado_cuenta
) ON TABLE visitante
    TO rv_visitante;

GRANT UPDATE (estado_pase) ON TABLE credencial_digital
    TO rv_visitante;

GRANT UPDATE (calificacion, indice_seguridad, opinion) ON TABLE evaluacion_experiencia
    TO rv_visitante;

-- [REQ-08] Permite quitar paradas al editar una ruta dinamica propia
--          (mantiene ruta_turistica sin DELETE para forzar borrado logico)
GRANT DELETE ON TABLE conforma
    TO rv_visitante;

-- [REQ-27] Rutas favoritas: agregar y eliminar fisicamente de su lista personal
GRANT DELETE ON TABLE ruta_favorita
    TO rv_visitante;

-- 3.5 Guia Turistico y Comercio Aliado (privilegios por columna):
--     - [REQ-17] Canje de credenciales digitales en punto de control
GRANT UPDATE (estado_pase, id_perfil_valida, fecha_hora_canje) ON TABLE credencial_digital
    TO rv_guia, rv_comercio;

-- -----------------------------------------------------------------------------
-- 4. Secuencias: USAGE (nextval) solo para los roles que insertan filas
-- -----------------------------------------------------------------------------
REVOKE ALL ON SEQUENCE
    seq_ubicacion_geografica,
    seq_hito,
    seq_hito_categoria,
    seq_cuenta_con,
    seq_ruta_turistica,
    seq_conforma,
    seq_credencial_digital,
    seq_recorrido,
    seq_paso,
    seq_evaluacion_experiencia,
    seq_visitante,
    seq_rango_explorador,
    seq_pasaporte_turistico,
    seq_insignia_turistica,
    seq_logro,
    seq_ruta_favorita
FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

-- Administrador y API: USAGE sobre todas las secuencias del integrante
GRANT USAGE ON SEQUENCE
    seq_ubicacion_geografica,
    seq_hito,
    seq_hito_categoria,
    seq_cuenta_con,
    seq_ruta_turistica,
    seq_conforma,
    seq_credencial_digital,
    seq_recorrido,
    seq_paso,
    seq_evaluacion_experiencia,
    seq_visitante,
    seq_rango_explorador,
    seq_pasaporte_turistico,
    seq_insignia_turistica,
    seq_logro,
    seq_ruta_favorita
TO rv_administrador, rv_app;

-- Visitante: USAGE solo sobre las secuencias de tablas donde inserta directamente
GRANT USAGE ON SEQUENCE
    seq_visitante,
    seq_ruta_turistica,
    seq_conforma,
    seq_credencial_digital,
    seq_recorrido,
    seq_paso,
    seq_evaluacion_experiencia,
    seq_ruta_favorita
TO rv_visitante;

-- -----------------------------------------------------------------------------
-- 5. Funciones y procedimientos almacenados de gabriel_bracho_triggers.sql
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    v_fn TEXT;
BEGIN
    -- Funciones de trigger: nadie las invoca directamente desde la aplicacion.
    FOREACH v_fn IN ARRAY ARRAY[
        'fn_validar_hito_horario_obligatorio()',
        'fn_validar_hito_categoria_obligatoria()',
        'fn_validar_ruta_composicion_minima()',
        'fn_validar_conforma_orden_consecutivo()',
        'fn_validar_ruta_creador_visitante()',
        'fn_validar_credencial_digital()',
        'fn_validar_recorrido_completado()',
        'fn_actualizar_recorridos_realizados()',
        'fn_validar_evaluacion_experiencia()',
        'fn_gestionar_pasaporte_visitante()',
        'fn_validar_estado_pasaporte()',
        'fn_trg_paso_actualizar_pasaporte()',
        'fn_trg_recorrido_actualizar_pasaporte()'
    ]
    LOOP
        IF to_regprocedure(v_fn) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_fn);
        ELSE
            RAISE NOTICE 'Seguridad GB: % no existe; ejecute gabriel_bracho_triggers.sql y repita este script', v_fn;
        END IF;
    END LOOP;

    -- Funcion auxiliar de recalculo manual de pasaporte: solo administrador y API
    IF to_regprocedure('fn_recalcular_pasaporte_visitante(numeric)') IS NOT NULL THEN
        REVOKE ALL ON FUNCTION fn_recalcular_pasaporte_visitante(NUMERIC) FROM PUBLIC;
        GRANT EXECUTE ON FUNCTION fn_recalcular_pasaporte_visitante(NUMERIC)
            TO rv_administrador, rv_app;
    ELSE
        RAISE NOTICE 'Seguridad GB: fn_recalcular_pasaporte_visitante(numeric) no existe; ejecute gabriel_bracho_triggers.sql y repita este script';
    END IF;

    -- Procedimientos almacenados de negocio (sp_*): ejecucion por actor autorizado
    IF to_regprocedure('sp_auditar_sello_paso(numeric, boolean)') IS NOT NULL THEN
        REVOKE ALL ON PROCEDURE sp_auditar_sello_paso(NUMERIC, BOOLEAN) FROM PUBLIC;
        GRANT EXECUTE ON PROCEDURE sp_auditar_sello_paso(NUMERIC, BOOLEAN)
            TO rv_administrador, rv_ente_publico, rv_app;
    ELSE
        RAISE NOTICE 'Seguridad GB: sp_auditar_sello_paso(numeric, boolean) no existe; ejecute gabriel_bracho_triggers.sql y repita este script';
    END IF;

    IF to_regprocedure('sp_canjear_credencial_digital(character varying, numeric, timestamp without time zone)') IS NOT NULL THEN
        REVOKE ALL ON PROCEDURE sp_canjear_credencial_digital(VARCHAR, NUMERIC, TIMESTAMP) FROM PUBLIC;
        GRANT EXECUTE ON PROCEDURE sp_canjear_credencial_digital(VARCHAR, NUMERIC, TIMESTAMP)
            TO rv_administrador, rv_guia, rv_comercio, rv_app;
    ELSE
        RAISE NOTICE 'Seguridad GB: sp_canjear_credencial_digital no existe; ejecute gabriel_bracho_triggers.sql y repita este script';
    END IF;

    IF to_regprocedure('sp_cerrar_recorrido_ruta(numeric, numeric, timestamp without time zone)') IS NOT NULL THEN
        REVOKE ALL ON PROCEDURE sp_cerrar_recorrido_ruta(NUMERIC, NUMERIC, TIMESTAMP) FROM PUBLIC;
        GRANT EXECUTE ON PROCEDURE sp_cerrar_recorrido_ruta(NUMERIC, NUMERIC, TIMESTAMP)
            TO rv_administrador, rv_visitante, rv_app;
    ELSE
        RAISE NOTICE 'Seguridad GB: sp_cerrar_recorrido_ruta no existe; ejecute gabriel_bracho_triggers.sql y repita este script';
    END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. Supabase: quitar privilegios por defecto de anon y authenticated sobre los
--    objetos de este integrante (tablas, secuencias y rutinas en public).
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
                'REVOKE ALL ON TABLE ubicacion_geografica, hito, hito_categoria, cuenta_con, '
                'ruta_turistica, conforma, credencial_digital, recorrido, paso, '
                'evaluacion_experiencia, visitante, rango_explorador, pasaporte_turistico, '
                'insignia_turistica, logro, ruta_favorita FROM %I', v_rol);
            EXECUTE format(
                'REVOKE ALL ON SEQUENCE seq_ubicacion_geografica, seq_hito, seq_hito_categoria, '
                'seq_cuenta_con, seq_ruta_turistica, seq_conforma, seq_credencial_digital, '
                'seq_recorrido, seq_paso, seq_evaluacion_experiencia, seq_visitante, '
                'seq_rango_explorador, seq_pasaporte_turistico, seq_insignia_turistica, '
                'seq_logro, seq_ruta_favorita FROM %I', v_rol);
            FOR v_fn IN
                SELECT p.oid::regprocedure::text
                  FROM pg_proc p
                  JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public'
                   AND p.proname IN (
                       'fn_validar_hito_horario_obligatorio',
                       'fn_validar_hito_categoria_obligatoria',
                       'fn_validar_ruta_composicion_minima',
                       'fn_validar_conforma_orden_consecutivo',
                       'fn_validar_ruta_creador_visitante',
                       'fn_validar_credencial_digital',
                       'fn_validar_recorrido_completado',
                       'fn_actualizar_recorridos_realizados',
                       'fn_validar_evaluacion_experiencia',
                       'fn_recalcular_pasaporte_visitante',
                       'fn_gestionar_pasaporte_visitante',
                       'fn_validar_estado_pasaporte',
                       'fn_trg_paso_actualizar_pasaporte',
                       'fn_trg_recorrido_actualizar_pasaporte',
                       'sp_auditar_sello_paso',
                       'sp_canjear_credencial_digital',
                       'sp_cerrar_recorrido_ruta'
                   )
            LOOP
                EXECUTE format('REVOKE ALL ON ROUTINE %s FROM %I', v_fn, v_rol);
            END LOOP;
            RAISE NOTICE 'Seguridad GB: privilegios revocados a % (Supabase)', v_rol;
        END IF;
    END LOOP;
END;
$$;