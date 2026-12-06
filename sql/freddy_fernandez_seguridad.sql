-- =============================================================================
-- RutasVenezuela - Plataforma de Rutas Turisticas y Culturales de Venezuela
-- Script: freddy_fernandez_seguridad.sql  (PostgreSQL)
-- Autor: Freddy Fernandez
-- Contenido: SEGURIDAD LOGICA de los modulos de Freddy Fernandez (D-07, D-12,
--            D-31, D-32, D-33, D-37):
--            - VA-02 Cronogramas y actividades culturales (cronograma, actividad)
--            - Feature 07 Guias turisticos, comercios aliados y adscripcion a rutas
--              (guia, guia_especialidad, guia_idioma, trabaja, sirve, comercio, disponible)
--            - Feature 10 Experiencias turisticas promocionales (experiencia_turistica, incluye)
--            - Feature 11 Incidencias en ruta (reporte_ruta)
--            Roles de grupo por actor y privilegios de minimo privilegio sobre
--            tablas, columnas, secuencias, funciones y procedimientos almacenados
--            de freddy_fernandez_triggers.sql.
--
-- Orden de ejecucion: create.sql -> alter.sql -> insert.sql ->
--                     freddy_fernandez_triggers.sql -> este script
-- (docker-compose.yml lo monta como 07_freddy_fernandez_seguridad.sql)
--
-- Matriz de privilegios resumida:
--
--   Rol               VA-02             Feature 07 (guia/comercio)        Feature 10 (exp./inc.)  Feature 11 (reporte_ruta)
--   ----------------  ----------------  --------------------------------  ----------------------  --------------------------
--   rv_administrador  SELECT INS UPD DEL  SELECT INS UPD DEL              SELECT INS UPD DEL      SELECT
--   rv_ente_publico   SELECT INS UPD DEL  SELECT (comercio sin cta.)      SELECT                  SELECT INS UPD
--   rv_visitante      SELECT            SELECT (comercio sin cta.)        SELECT                  SELECT INS UPD* (prelim.)
--   rv_guia           SELECT            SELECT (+UPD* guia, INS/DEL* cfg) SELECT INS UPD DEL      SELECT INS UPD* (prelim.)
--   rv_comercio       SELECT            SELECT (+UPD* comercio, INS/DEL)  SELECT INS UPD DEL      SELECT
--   rv_app            SELECT INS UPD DEL  SELECT INS UPD DEL              SELECT INS UPD DEL      SELECT INS UPD DEL
--
--   (*) rv_guia solo actualiza (acreditacion, anios_trayectoria, tarifa_horaria)
--       y gestiona sus especialidades, idiomas, zonas (trabaja) y rutas (sirve).
--       rv_comercio solo actualiza sus datos editables sin modificar rif.
--       rv_visitante y rv_guia solo actualizan (narrativa_evento, nivel_severidad)
--       en reporte_ruta mientras el reporte esta en estado preliminar (D-33).
--
-- Procedimientos almacenados (sp_*):
--   - sp_finalizar_cronograma, sp_cancelar_actividad -> rv_administrador, rv_ente_publico, rv_app
--   - sp_verificar_incidencia, sp_prorrogar_incidencia, sp_cerrar_incidencia -> rv_ente_publico, rv_app
--
-- [REQ-04] Lectura de cronogramas para todos; gestion para admin y ente publico.
-- [REQ-23][REQ-24][REQ-09][D-31] rv_app recibe SELECT y DML sobre guia y comercio
-- (desbloquea login de 01-auth bajo rol restringido); cuenta_bancaria se oculta
-- a terceros mediante privilegios por columna.
-- [REQ-18][REQ-19][D-33] Visitante y guia notifican en preliminar; ente publico
-- verifica, prorroga y cierra incidencias.
--
-- Los usuarios con LOGIN se crean aparte y se agregan al rol que corresponda,
-- sin escribir contrasenas en este script. Por ejemplo:
--   CREATE ROLE rutas_api LOGIN PASSWORD '...' IN ROLE rv_app;
--
-- Idempotente: se puede ejecutar varias veces. Las funciones y procedimientos viven
-- en freddy_fernandez_triggers.sql; si aun no existen, sus privilegios se omiten
-- con un NOTICE y basta con volver a ejecutar este script despues de cargarlos.
--
-- Dependencias de otros modulos (las otorga el autor de cada tabla siguiendo
-- este mismo patron): los triggers de VA-02 se ejecutan con los privilegios
-- de quien modifica la fila, por lo que rv_administrador, rv_ente_publico y
-- rv_app necesitan SELECT sobre hito (fn_actividad_validar), y quien actualice
-- hito.estado_operativo necesita UPDATE sobre actividad
-- (fn_hito_cancelar_actividades).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Roles de grupo por actor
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
-- Tablas: lectura para todos los actores, escritura solo administrador,
-- ente publico y la aplicacion. Sin TRUNCATE, REFERENCES ni TRIGGER.
-- -----------------------------------------------------------------------------
REVOKE ALL ON TABLE cronograma, actividad
    FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

GRANT SELECT ON TABLE cronograma, actividad
    TO rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

GRANT INSERT, UPDATE, DELETE ON TABLE cronograma, actividad
    TO rv_administrador, rv_ente_publico, rv_app;

-- -----------------------------------------------------------------------------
-- Secuencias: USAGE (nextval) solo para quien inserta.
-- -----------------------------------------------------------------------------
REVOKE ALL ON SEQUENCE seq_cronograma, seq_actividad
    FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

GRANT USAGE ON SEQUENCE seq_cronograma, seq_actividad
    TO rv_administrador, rv_ente_publico, rv_app;

-- -----------------------------------------------------------------------------
-- Funciones de freddy_fernandez_triggers.sql
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    v_fn TEXT;
BEGIN
    -- Funciones de trigger: nadie las invoca directamente.
    FOREACH v_fn IN ARRAY ARRAY['fn_actividad_validar()',
                                'fn_cronograma_validar_periodo()',
                                'fn_cronograma_finalizar_actividades()',
                                'fn_hito_cancelar_actividades()',
                                'fn_cronograma_tiene_actividades()']
    LOOP
        IF to_regprocedure(v_fn) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_fn);
        ELSE
            RAISE NOTICE 'Seguridad VA-02: % no existe; ejecute freddy_fernandez_triggers.sql y repita este script', v_fn;
        END IF;
    END LOOP;

    -- Vigencia: solo el administrador y la aplicacion.
    IF to_regprocedure('fn_finalizar_cronogramas_vencidos()') IS NOT NULL THEN
        REVOKE ALL ON FUNCTION fn_finalizar_cronogramas_vencidos() FROM PUBLIC;
        GRANT EXECUTE ON FUNCTION fn_finalizar_cronogramas_vencidos() TO rv_administrador, rv_app;
    ELSE
        RAISE NOTICE 'Seguridad VA-02: fn_finalizar_cronogramas_vencidos() no existe; ejecute freddy_fernandez_triggers.sql y repita este script';
    END IF;
END;
$$;

-- =============================================================================
-- Feature 07: Guias turisticos, comercios aliados y adscripcion a rutas
-- ([REQ-23], [REQ-24], [REQ-09] sirve, [D-31])
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Revocacion previa sobre las 7 tablas (idempotente y sin TRUNCATE/REFERENCES/TRIGGER)
-- -----------------------------------------------------------------------------
REVOKE ALL ON TABLE
    guia,
    guia_especialidad,
    guia_idioma,
    trabaja,
    sirve,
    comercio,
    disponible
FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

-- -----------------------------------------------------------------------------
-- Administrador y API (rv_app): DML completo (cierra deuda 01-auth sobre guia/comercio)
-- -----------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    guia,
    guia_especialidad,
    guia_idioma,
    trabaja,
    sirve,
    comercio,
    disponible
TO rv_administrador, rv_app;

-- -----------------------------------------------------------------------------
-- Lectura para actores externos (ocultando comercio.cuenta_bancaria a terceros)
-- -----------------------------------------------------------------------------
GRANT SELECT ON TABLE
    guia,
    guia_especialidad,
    guia_idioma,
    trabaja,
    sirve,
    disponible
TO rv_ente_publico, rv_visitante, rv_guia, rv_comercio;

GRANT SELECT (
    id_comercio,
    rif,
    razon_social,
    categoria_comercial,
    aforo,
    permiso_sanitario,
    id_ubicacion_geografica,
    id_perfil
) ON TABLE comercio
TO rv_ente_publico, rv_visitante, rv_guia;

GRANT SELECT ON TABLE comercio
TO rv_comercio;

-- -----------------------------------------------------------------------------
-- Autogestion acotada para Guia (/mi-guia) y Comercio (/mi-comercio) [D-31]
-- -----------------------------------------------------------------------------
GRANT UPDATE (acreditacion, anios_trayectoria, tarifa_horaria) ON TABLE guia
TO rv_guia;

GRANT INSERT, DELETE ON TABLE
    guia_especialidad,
    guia_idioma,
    trabaja,
    sirve
TO rv_guia;

GRANT UPDATE (
    razon_social,
    categoria_comercial,
    aforo,
    permiso_sanitario,
    cuenta_bancaria,
    id_ubicacion_geografica
) ON TABLE comercio
TO rv_comercio;

GRANT INSERT, DELETE ON TABLE disponible
TO rv_comercio;

-- -----------------------------------------------------------------------------
-- Secuencias de Feature 07: USAGE (nextval) solo para quien inserta
-- -----------------------------------------------------------------------------
REVOKE ALL ON SEQUENCE
    seq_guia,
    seq_guia_especialidad,
    seq_guia_idioma,
    seq_trabaja,
    seq_sirve,
    seq_comercio,
    seq_disponible
FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

GRANT USAGE ON SEQUENCE
    seq_guia,
    seq_guia_especialidad,
    seq_guia_idioma,
    seq_trabaja,
    seq_sirve,
    seq_comercio,
    seq_disponible
TO rv_administrador, rv_app;

GRANT USAGE ON SEQUENCE
    seq_guia_especialidad,
    seq_guia_idioma,
    seq_trabaja,
    seq_sirve
TO rv_guia;

GRANT USAGE ON SEQUENCE seq_disponible
TO rv_comercio;

DO $$
DECLARE
    v_fn TEXT;
BEGIN
    FOREACH v_fn IN ARRAY ARRAY[
        'fn_guia_claves_inmutables()',
        'fn_comercio_rif_inmutable()',
        'fn_sirve_validar_coherencia()',
        'fn_trabaja_validar_sirve()'
    ]
    LOOP
        IF to_regprocedure(v_fn) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_fn);
        ELSE
            RAISE NOTICE 'Seguridad Feature 07: % no existe; ejecute freddy_fernandez_triggers.sql y repita este script', v_fn;
        END IF;
    END LOOP;
END;
$$;

-- =============================================================================
-- Feature 10: Experiencias turisticas promocionales
-- ([REQ-13], [REQ-14], [REQ-15], [REQ-29], [RR-28], [D-32])
-- =============================================================================

REVOKE ALL ON TABLE
    experiencia_turistica,
    incluye
FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

-- Administrador, comercios aliados, guias turisticos y API (rv_app): DML completo
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    experiencia_turistica,
    incluye
TO rv_administrador, rv_comercio, rv_guia, rv_app;

-- Visitantes y entes publicos: solo lectura del catalogo y promociones vigentes
GRANT SELECT ON TABLE
    experiencia_turistica,
    incluye
TO rv_visitante, rv_ente_publico;

REVOKE ALL ON SEQUENCE
    seq_experiencia_turistica,
    seq_incluye
FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

GRANT USAGE ON SEQUENCE
    seq_experiencia_turistica,
    seq_incluye
TO rv_administrador, rv_comercio, rv_guia, rv_app;

DO $$
DECLARE
    v_fn TEXT;
BEGIN
    FOREACH v_fn IN ARRAY ARRAY['fn_experiencia_validar_precio()',
                                'fn_experiencia_tiene_hitos()']
    LOOP
        IF to_regprocedure(v_fn) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_fn);
        ELSE
            RAISE NOTICE 'Seguridad Feature 10: % no existe; ejecute freddy_fernandez_triggers.sql y repita este script', v_fn;
        END IF;
    END LOOP;
END;
$$;

-- =============================================================================
-- Feature 11: Incidencias en ruta (reporte_ruta)
-- ([REQ-18], [REQ-19], [RR-38]..[RR-45], [D-33])
-- =============================================================================

REVOKE ALL ON TABLE reporte_ruta
FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

-- Backend NestJS (rv_app)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE reporte_ruta
TO rv_app;

-- Ente publico: lectura, notificacion directa y ciclo institucional (verificar/prorrogar/cerrar)
GRANT SELECT, INSERT, UPDATE ON TABLE reporte_ruta
TO rv_ente_publico;

-- Visitante y guia: lectura, reporte preliminar y edicion acotada en preliminar (D-33)
GRANT SELECT, INSERT ON TABLE reporte_ruta
TO rv_visitante, rv_guia;

GRANT UPDATE (narrativa_evento, nivel_severidad) ON TABLE reporte_ruta
TO rv_visitante, rv_guia;

-- Administrador y comercio: solo lectura de monitoreo
GRANT SELECT ON TABLE reporte_ruta
TO rv_administrador, rv_comercio;

REVOKE ALL ON SEQUENCE
    seq_reporte_ruta,
    seq_numero_reporte
FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app;

GRANT USAGE, SELECT ON SEQUENCE
    seq_reporte_ruta,
    seq_numero_reporte
TO rv_app, rv_ente_publico, rv_visitante, rv_guia;

DO $$
DECLARE
    v_fn TEXT;
BEGIN
    FOREACH v_fn IN ARRAY ARRAY['fn_reporte_validar()']
    LOOP
        IF to_regprocedure(v_fn) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_fn);
        ELSE
            RAISE NOTICE 'Seguridad Feature 11: % no existe; ejecute freddy_fernandez_triggers.sql y repita este script', v_fn;
        END IF;
    END LOOP;
END;
$$;

-- =============================================================================
-- Procedimientos almacenados de negocio (sp_*) de freddy_fernandez_triggers.sql
-- =============================================================================
DO $$
DECLARE
    v_sp TEXT;
BEGIN
    -- VA-02 (Cronogramas y actividades): administrador, ente publico y API
    FOREACH v_sp IN ARRAY ARRAY[
        'sp_finalizar_cronograma(numeric)',
        'sp_cancelar_actividad(numeric)'
    ]
    LOOP
        IF to_regprocedure(v_sp) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON PROCEDURE %s FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app', v_sp);
            EXECUTE format('GRANT EXECUTE ON PROCEDURE %s TO rv_administrador, rv_ente_publico, rv_app', v_sp);
        ELSE
            RAISE NOTICE 'Seguridad SP VA-02: % no existe; ejecute freddy_fernandez_triggers.sql y repita este script', v_sp;
        END IF;
    END LOOP;

    -- Feature 11 (Incidencias en ruta, D-33): exclusivos de ente publico y API
    FOREACH v_sp IN ARRAY ARRAY[
        'sp_verificar_incidencia(numeric, numeric, timestamp without time zone, character varying)',
        'sp_prorrogar_incidencia(numeric, timestamp without time zone, text)',
        'sp_cerrar_incidencia(numeric, numeric)'
    ]
    LOOP
        IF to_regprocedure(v_sp) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON PROCEDURE %s FROM PUBLIC, rv_administrador, rv_ente_publico, rv_visitante, rv_guia, rv_comercio, rv_app', v_sp);
            EXECUTE format('GRANT EXECUTE ON PROCEDURE %s TO rv_ente_publico, rv_app', v_sp);
        ELSE
            RAISE NOTICE 'Seguridad SP Feature 11: % no existe; ejecute freddy_fernandez_triggers.sql y repita este script', v_sp;
        END IF;
    END LOOP;
END;
$$;

-- -----------------------------------------------------------------------------
-- Supabase: revocar privilegios por defecto a anon y authenticated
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
                'REVOKE ALL ON TABLE cronograma, actividad, guia, guia_especialidad, '
                'guia_idioma, trabaja, sirve, comercio, disponible, '
                'experiencia_turistica, incluye, reporte_ruta FROM %I',
                v_rol
            );
            EXECUTE format(
                'REVOKE ALL ON SEQUENCE seq_cronograma, seq_actividad, seq_guia, '
                'seq_guia_especialidad, seq_guia_idioma, seq_trabaja, seq_sirve, '
                'seq_comercio, seq_disponible, seq_experiencia_turistica, seq_incluye, '
                'seq_reporte_ruta, seq_numero_reporte FROM %I',
                v_rol
            );
            FOR v_fn IN
                SELECT p.oid::regprocedure::text
                  FROM pg_proc p
                  JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public'
                   AND p.proname IN (
                       'fn_actividad_validar',
                       'fn_cronograma_validar_periodo',
                       'fn_cronograma_finalizar_actividades',
                       'fn_hito_cancelar_actividades',
                       'fn_cronograma_tiene_actividades',
                       'fn_finalizar_cronogramas_vencidos',
                       'fn_guia_claves_inmutables',
                       'fn_comercio_rif_inmutable',
                       'fn_sirve_validar_coherencia',
                       'fn_trabaja_validar_sirve',
                       'fn_experiencia_validar_precio',
                       'fn_experiencia_tiene_hitos',
                       'fn_reporte_validar',
                       'sp_finalizar_cronograma',
                       'sp_cancelar_actividad',
                       'sp_verificar_incidencia',
                       'sp_prorrogar_incidencia',
                       'sp_cerrar_incidencia'
                   )
            LOOP
                EXECUTE format('REVOKE ALL ON ROUTINE %s FROM %I', v_fn, v_rol);
            END LOOP;
            RAISE NOTICE 'Seguridad FF: privilegios revocados a % (Supabase)', v_rol;
        END IF;
    END LOOP;
END;
$$;
