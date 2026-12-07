-- =============================================================================
-- RutasVenezuela - Plataforma de Rutas Turisticas y Culturales de Venezuela
-- Script: freddy_fernandez_triggers.sql  (PostgreSQL / PL/pgSQL)
-- Autor: Freddy Fernandez
-- Contenido: reglas de integridad y procedimientos almacenados de los modulos
--            a cargo de Freddy Fernandez:
--              - VA-02 Cronogramas y actividades culturales (cronograma, actividad)
--              - Feature 07 Guias y comercios aliados (guia, comercio, trabaja, sirve)
--              - Modulo 5 Experiencias turisticas promocionales (experiencia_turistica, incluye)
--              - Modulo 7 Incidencias en ruta (reporte_ruta)
--              - Procedimientos almacenados de negocio (sp_*)
--
--   RR-08  Todo Cronograma tiene al menos una actividad.
--   RR-11  La fecha de la actividad esta dentro del periodo del cronograma.
--   RR-12  Ninguna actividad Activa si el hito esta clausurado/cerrado.
--          Transicion automatica: si el hito pasa a clausurado temporalmente
--          o cerrado permanentemente, sus actividades Activa pasan a Cancelada.
--   RR-13  Ninguna actividad Activa si el cronograma esta Finalizado.
--          Transicion automatica: al finalizar un cronograma, sus actividades
--          Activa pasan a Finalizada.
--   Vigencia: fn_finalizar_cronogramas_vencidos() finaliza los cronogramas
--          cuya fecha de fin ya paso (la invoca el backend a diario).
--   D-31   Inmutabilidad de claves naturales de guia (rtn, codigo_licencia) y
--          comercio (rif), y coherencia geografica sirve <= trabaja (solo
--          rutas fijas cuyo municipio esta en trabaja).
--   RR-28  Toda Experiencia_Turistica incluye al menos un hito en incluye.
--   RR-29  (complemento) El precio_total de experiencia_turistica no es negativo.
--   RR-42 / RR-43 / RR-44 / RR-45 / D-33: validacion integral de reporte_ruta
--          (autor valido, transiciones de estado, vigencia, inmutabilidad de
--           auditoria y bloqueo de edicion de visitante/guia fuera de preliminar).
--   SP     sp_finalizar_cronograma, sp_cancelar_actividad,
--          sp_verificar_incidencia, sp_prorrogar_incidencia, sp_cerrar_incidencia.
--
-- Orden de ejecucion: create.sql -> alter.sql -> insert.sql -> este script
-- Todas las excepciones usan ERRCODE 'P0001' y un mensaje con el codigo de la
-- regla, para que la aplicacion pueda mostrarlo al usuario.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- RR-11 / RR-12 / RR-13: validaciones de cada actividad
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_actividad_validar()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_cronograma  cronograma%ROWTYPE;
    v_estado_hito hito.estado_operativo%TYPE;
BEGIN
    SELECT * INTO v_cronograma
      FROM cronograma
     WHERE id_cronograma = NEW.id_cronograma;

    -- RR-11: la fecha de la actividad esta dentro del periodo del cronograma.
    IF CAST(NEW.fecha_act AS DATE) NOT BETWEEN CAST(v_cronograma.fecha_inicio AS DATE)
                                           AND CAST(v_cronograma.fecha_fin AS DATE) THEN
        RAISE EXCEPTION 'RR-11: la fecha de la actividad (%) debe estar entre % y % (periodo del cronograma)',
            CAST(NEW.fecha_act AS DATE),
            CAST(v_cronograma.fecha_inicio AS DATE),
            CAST(v_cronograma.fecha_fin AS DATE)
            USING ERRCODE = 'P0001';
    END IF;

    IF NEW.estado_actividad = 'Activa' THEN
        -- RR-13: no hay actividades Activa en un cronograma Finalizado.
        IF v_cronograma.estado_cronograma = 'Finalizado' THEN
            RAISE EXCEPTION 'RR-13: el cronograma "%" esta Finalizado; no admite actividades activas',
                v_cronograma.nombre_cronograma
                USING ERRCODE = 'P0001';
        END IF;

        -- RR-12: no hay actividades Activa en un hito clausurado o cerrado.
        SELECT estado_operativo INTO v_estado_hito
          FROM hito
         WHERE id_hito = v_cronograma.id_hito;

        IF v_estado_hito IN ('clausurado temporalmente', 'cerrado permanentemente') THEN
            RAISE EXCEPTION 'RR-12: el hito esta % y no admite actividades activas', v_estado_hito
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_actividad_validar ON actividad;
CREATE TRIGGER trg_actividad_validar
    BEFORE INSERT OR UPDATE ON actividad
    FOR EACH ROW
    EXECUTE FUNCTION fn_actividad_validar();


-- -----------------------------------------------------------------------------
-- RR-11: al cambiar el periodo del cronograma, sus actividades siguen dentro
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_cronograma_validar_periodo()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_fuera INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_fuera
      FROM actividad a
     WHERE a.id_cronograma = NEW.id_cronograma
       AND CAST(a.fecha_act AS DATE) NOT BETWEEN CAST(NEW.fecha_inicio AS DATE)
                                             AND CAST(NEW.fecha_fin AS DATE);

    IF v_fuera > 0 THEN
        RAISE EXCEPTION 'RR-11: % actividad(es) quedarian fuera del nuevo periodo del cronograma', v_fuera
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cronograma_validar_periodo ON cronograma;
CREATE TRIGGER trg_cronograma_validar_periodo
    BEFORE UPDATE OF fecha_inicio, fecha_fin ON cronograma
    FOR EACH ROW
    EXECUTE FUNCTION fn_cronograma_validar_periodo();


-- -----------------------------------------------------------------------------
-- RR-13 (transicion): cronograma Finalizado -> actividades Activa a Finalizada
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_cronograma_finalizar_actividades()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.estado_cronograma = 'Finalizado' AND OLD.estado_cronograma <> 'Finalizado' THEN
        UPDATE actividad
           SET estado_actividad = 'Finalizada'
         WHERE id_cronograma = NEW.id_cronograma
           AND estado_actividad = 'Activa';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cronograma_finalizar_actividades ON cronograma;
CREATE TRIGGER trg_cronograma_finalizar_actividades
    AFTER UPDATE OF estado_cronograma ON cronograma
    FOR EACH ROW
    EXECUTE FUNCTION fn_cronograma_finalizar_actividades();


-- -----------------------------------------------------------------------------
-- RR-12 (transicion): hito clausurado/cerrado -> actividades Activa a Cancelada
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_hito_cancelar_actividades()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.estado_operativo IN ('clausurado temporalmente', 'cerrado permanentemente')
       AND OLD.estado_operativo IS DISTINCT FROM NEW.estado_operativo THEN
        UPDATE actividad a
           SET estado_actividad = 'Cancelada'
          FROM cronograma c
         WHERE a.id_cronograma = c.id_cronograma
           AND c.id_hito = NEW.id_hito
           AND a.estado_actividad = 'Activa';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_hito_cancelar_actividades ON hito;
CREATE TRIGGER trg_hito_cancelar_actividades
    AFTER UPDATE OF estado_operativo ON hito
    FOR EACH ROW
    EXECUTE FUNCTION fn_hito_cancelar_actividades();


-- -----------------------------------------------------------------------------
-- RR-08: todo cronograma tiene al menos una actividad.
-- Se verifica al final de la transaccion (DEFERRABLE INITIALLY DEFERRED) para
-- permitir insertar el cronograma y luego sus actividades.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_cronograma_tiene_actividades()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_cronograma cronograma.id_cronograma%TYPE;
BEGIN
    IF TG_TABLE_NAME = 'cronograma' THEN
        v_id_cronograma := NEW.id_cronograma;
    ELSE
        v_id_cronograma := OLD.id_cronograma;
    END IF;

    -- Si el cronograma ya no existe (borrado en cascada) no hay nada que validar.
    IF EXISTS (SELECT 1 FROM cronograma WHERE id_cronograma = v_id_cronograma)
       AND NOT EXISTS (SELECT 1 FROM actividad WHERE id_cronograma = v_id_cronograma) THEN
        RAISE EXCEPTION 'RR-08: el cronograma % debe tener al menos una actividad', v_id_cronograma
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_cronograma_tiene_actividades ON cronograma;
CREATE CONSTRAINT TRIGGER trg_cronograma_tiene_actividades
    AFTER INSERT ON cronograma
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_cronograma_tiene_actividades();

DROP TRIGGER IF EXISTS trg_actividad_cronograma_no_vacio ON actividad;
CREATE CONSTRAINT TRIGGER trg_actividad_cronograma_no_vacio
    AFTER DELETE OR UPDATE OF id_cronograma ON actividad
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_cronograma_tiene_actividades();


-- -----------------------------------------------------------------------------
-- Vigencia: finaliza los cronogramas Activo cuya fecha de fin ya paso.
-- El trigger trg_cronograma_finalizar_actividades pasa sus actividades Activa
-- a Finalizada. Devuelve la cantidad de cronogramas finalizados.
-- Uso: SELECT fn_finalizar_cronogramas_vencidos();
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_finalizar_cronogramas_vencidos()
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_cantidad INTEGER;
BEGIN
    UPDATE cronograma
       SET estado_cronograma = 'Finalizado'
     WHERE estado_cronograma = 'Activo'
       AND fecha_fin < LOCALTIMESTAMP;

    GET DIAGNOSTICS v_cantidad = ROW_COUNT;
    RETURN v_cantidad;
END;
$$;


-- =============================================================================
-- FEATURE 07. Guias turisticos, comercios aliados y adscripcion a rutas (D-31)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- D-31: RTN y codigo de licencia de un guia son inmutables tras el registro.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_guia_claves_inmutables()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'D-31: el RTN y el codigo de licencia de un guia son inmutables tras el registro'
        USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS trg_guia_claves_inmutables ON guia;
CREATE TRIGGER trg_guia_claves_inmutables
    BEFORE UPDATE OF rtn, codigo_licencia ON guia
    FOR EACH ROW
    WHEN (OLD.rtn IS DISTINCT FROM NEW.rtn
          OR OLD.codigo_licencia IS DISTINCT FROM NEW.codigo_licencia)
    EXECUTE FUNCTION fn_guia_claves_inmutables();


-- -----------------------------------------------------------------------------
-- D-31: el RIF de un comercio aliado es inmutable tras el registro.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_comercio_rif_inmutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'D-31: el RIF de un comercio aliado es inmutable tras el registro'
        USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS trg_comercio_rif_inmutable ON comercio;
CREATE TRIGGER trg_comercio_rif_inmutable
    BEFORE UPDATE OF rif ON comercio
    FOR EACH ROW
    WHEN (OLD.rif IS DISTINCT FROM NEW.rif)
    EXECUTE FUNCTION fn_comercio_rif_inmutable();


-- -----------------------------------------------------------------------------
-- D-31: en sirve, solo se admiten rutas fijas cuyo municipio pertenezca a
--       las zonas de operacion del guia en trabaja (sirve <= trabaja).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_sirve_validar_coherencia()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_municipio         ruta_turistica.id_municipio%TYPE;
    v_id_visitante_creador ruta_turistica.id_visitante_creador%TYPE;
BEGIN
    SELECT id_municipio, id_visitante_creador
      INTO v_id_municipio, v_id_visitante_creador
      FROM ruta_turistica
     WHERE id_ruta_turistica = NEW.id_ruta_turistica;

    IF FOUND THEN
        IF v_id_visitante_creador IS NOT NULL THEN
            RAISE EXCEPTION 'D-31: solo las rutas fijas admiten adscripcion de guias en sirve (ruta %)',
                NEW.id_ruta_turistica
                USING ERRCODE = 'P0001';
        END IF;

        IF NOT EXISTS (
            SELECT 1
              FROM trabaja
             WHERE id_guia = NEW.id_guia
               AND id_municipio = v_id_municipio
        ) THEN
            RAISE EXCEPTION 'D-31: el guia % debe operar en el municipio % (trabaja) para adscribirse a la ruta % en sirve',
                NEW.id_guia, v_id_municipio, NEW.id_ruta_turistica
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sirve_validar_coherencia ON sirve;
CREATE TRIGGER trg_sirve_validar_coherencia
    BEFORE INSERT OR UPDATE OF id_guia, id_ruta_turistica ON sirve
    FOR EACH ROW
    EXECUTE FUNCTION fn_sirve_validar_coherencia();


-- -----------------------------------------------------------------------------
-- D-31: no se puede retirar de trabaja un municipio mientras el guia conserve
--       rutas adscritas en sirve dentro de ese municipio (diferido para permitir
--       reemplazo transaccional DELETE + INSERT y borrado completo del guia).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_trabaja_validar_sirve()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'UPDATE'
       AND OLD.id_guia = NEW.id_guia
       AND OLD.id_municipio = NEW.id_municipio THEN
        RETURN NULL;
    END IF;

    -- Si el guia ya fue eliminado en la misma transaccion, no aplica.
    IF NOT EXISTS (SELECT 1 FROM guia WHERE id_guia = OLD.id_guia) THEN
        RETURN NULL;
    END IF;

    -- Si la combinacion sigue existiendo (reemplazo DELETE + INSERT), no aplica.
    IF EXISTS (
        SELECT 1
          FROM trabaja
         WHERE id_guia = OLD.id_guia
           AND id_municipio = OLD.id_municipio
    ) THEN
        RETURN NULL;
    END IF;

    IF EXISTS (
        SELECT 1
          FROM sirve s
          JOIN ruta_turistica rt ON rt.id_ruta_turistica = s.id_ruta_turistica
         WHERE s.id_guia = OLD.id_guia
           AND rt.id_municipio = OLD.id_municipio
    ) THEN
        RAISE EXCEPTION 'D-31: no se puede retirar el municipio % de trabaja del guia % mientras tenga rutas adscritas en sirve en ese municipio',
            OLD.id_municipio, OLD.id_guia
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_trabaja_validar_sirve ON trabaja;
CREATE CONSTRAINT TRIGGER trg_trabaja_validar_sirve
    AFTER DELETE OR UPDATE OF id_guia, id_municipio ON trabaja
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_trabaja_validar_sirve();


-- =============================================================================
-- MODULO 5. Experiencias turisticas promocionales (D-32)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- RR-29 (complemento): precio_total no puede ser negativo.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_experiencia_validar_precio()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.precio_total < 0 THEN
        RAISE EXCEPTION 'RR-29: el precio total de la experiencia no puede ser negativo (%)', NEW.precio_total
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_experiencia_validar_precio ON experiencia_turistica;
CREATE TRIGGER trg_experiencia_validar_precio
    BEFORE INSERT OR UPDATE OF precio_total ON experiencia_turistica
    FOR EACH ROW
    EXECUTE FUNCTION fn_experiencia_validar_precio();


-- -----------------------------------------------------------------------------
-- RR-28: toda experiencia_turistica incluye al menos un hito en incluye.
-- Se verifica al final de la transaccion (DEFERRABLE INITIALLY DEFERRED) para
-- permitir insertar la experiencia y luego sus filas en incluye, o reemplazar /
-- eliminar incluye antes de eliminar la experiencia en la misma transaccion.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_experiencia_tiene_hitos()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_ids               NUMERIC(10,0)[];
    v_id_experiencia    experiencia_turistica.id_experiencia_turistica%TYPE;
BEGIN
    IF TG_TABLE_NAME = 'experiencia_turistica' THEN
        v_ids := ARRAY[NEW.id_experiencia_turistica];
    ELSIF TG_OP = 'DELETE' THEN
        v_ids := ARRAY[OLD.id_experiencia_turistica];
    ELSIF OLD.id_experiencia_turistica IS DISTINCT FROM NEW.id_experiencia_turistica THEN
        v_ids := ARRAY[OLD.id_experiencia_turistica, NEW.id_experiencia_turistica];
    ELSE
        v_ids := ARRAY[NEW.id_experiencia_turistica];
    END IF;

    FOREACH v_id_experiencia IN ARRAY v_ids
    LOOP
        CONTINUE WHEN v_id_experiencia IS NULL;

        IF EXISTS (
            SELECT 1
              FROM experiencia_turistica
             WHERE id_experiencia_turistica = v_id_experiencia
        ) AND NOT EXISTS (
            SELECT 1
              FROM incluye
             WHERE id_experiencia_turistica = v_id_experiencia
        ) THEN
            RAISE EXCEPTION 'RR-28: la experiencia turistica % debe incluir al menos un hito', v_id_experiencia
                USING ERRCODE = 'P0001';
        END IF;
    END LOOP;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_experiencia_tiene_hitos ON experiencia_turistica;
CREATE CONSTRAINT TRIGGER trg_experiencia_tiene_hitos
    AFTER INSERT ON experiencia_turistica
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_experiencia_tiene_hitos();

DROP TRIGGER IF EXISTS trg_incluye_experiencia_no_vacia ON incluye;
CREATE CONSTRAINT TRIGGER trg_incluye_experiencia_no_vacia
    AFTER DELETE OR UPDATE OF id_experiencia_turistica ON incluye
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_experiencia_tiene_hitos();


-- =============================================================================
-- MODULO 7. Incidencias en ruta (reporte_ruta: RR-42..RR-45, D-33)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- RR-43: id_perfil_genera debe pertenecer a un visitante, guia o ente_publico
--        y es inmutable tras el registro (igual que numero_reporte).
-- RR-44: reportes generados por visitante/guia nacen en 'preliminar' sin
--        id_ente_verifica y solo pasan a 'activo'/'resuelto' con verificador;
--        los reportes en 'activo' o 'resuelto' deben tener id_ente_verifica,
--        y en 'preliminar' no pueden tener ente verificador ni retroceder desde
--        'activo'.
-- RR-45: un reporte en estado 'resuelto' es definitivo e irreversible.
-- D-33:  visitante y guia solo pueden editar un reporte en estado 'preliminar'.
-- RR-42: un reporte 'activo' debe tener fecha de resolucion o prorroga
--        vigente (>= CURRENT_DATE). Permite cerrar ('resuelto') o prorrogar
--        un reporte previamente vencido si la nueva fecha_prorroga >= hoy.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_reporte_validar()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_es_visitante BOOLEAN;
    v_es_guia      BOOLEAN;
    v_es_ente      BOOLEAN;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.id_perfil_genera IS DISTINCT FROM OLD.id_perfil_genera THEN
            RAISE EXCEPTION 'RR-43: el perfil generador del reporte es inmutable'
                USING ERRCODE = 'P0001';
        END IF;

        IF NEW.numero_reporte IS DISTINCT FROM OLD.numero_reporte THEN
            RAISE EXCEPTION 'RR-40: el numero correlativo del reporte es inmutable'
                USING ERRCODE = 'P0001';
        END IF;

        IF OLD.estado_operativo = 'resuelto' THEN
            RAISE EXCEPTION 'RR-45: un reporte en estado resuelto es definitivo y no puede modificarse ni reabrirse'
                USING ERRCODE = 'P0001';
        END IF;

        IF OLD.estado_operativo = 'activo' AND NEW.estado_operativo = 'preliminar' THEN
            RAISE EXCEPTION 'RR-44: un reporte activo no puede volver al estado preliminar'
                USING ERRCODE = 'P0001';
        END IF;

        IF OLD.estado_operativo <> 'preliminar'
           AND (
               (EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rv_visitante') AND pg_has_role(current_user, 'rv_visitante', 'USAGE'))
               OR (EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rv_guia') AND pg_has_role(current_user, 'rv_guia', 'USAGE'))
           )
           AND NOT (EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rv_ente_publico') AND pg_has_role(current_user, 'rv_ente_publico', 'USAGE'))
           AND NOT (EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rv_administrador') AND pg_has_role(current_user, 'rv_administrador', 'USAGE'))
           AND NOT (EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rv_app') AND pg_has_role(current_user, 'rv_app', 'USAGE')) THEN
            RAISE EXCEPTION 'D-33: visitante y guia solo pueden editar un reporte mientras se encuentre en estado preliminar'
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    SELECT EXISTS (SELECT 1 FROM visitante WHERE id_perfil = NEW.id_perfil_genera),
           EXISTS (SELECT 1 FROM guia WHERE id_perfil = NEW.id_perfil_genera),
           EXISTS (SELECT 1 FROM ente_publico WHERE id_perfil = NEW.id_perfil_genera)
      INTO v_es_visitante, v_es_guia, v_es_ente;

    IF NOT (v_es_visitante OR v_es_guia OR v_es_ente) THEN
        RAISE EXCEPTION 'El perfil generador del reporte (%) debe pertenecer a un visitante, guia o ente publico [RR-43]',
            NEW.id_perfil_genera
            USING ERRCODE = 'P0001';
    END IF;

    IF v_es_visitante OR v_es_guia THEN
        IF (NEW.estado_operativo = 'preliminar') IS DISTINCT FROM (NEW.id_ente_verifica IS NULL) THEN
            RAISE EXCEPTION 'RR-44: los reportes de visitante o guia requieren estado preliminar sin ente verificador o estado activo/resuelto con ente verificador'
                USING ERRCODE = 'P0001';
        END IF;
    ELSIF v_es_ente THEN
        IF NEW.estado_operativo = 'preliminar' AND NEW.id_ente_verifica IS NOT NULL THEN
            RAISE EXCEPTION 'RR-44: un reporte en estado preliminar no puede tener ente publico verificador'
                USING ERRCODE = 'P0001';
        ELSIF NEW.estado_operativo IN ('activo', 'resuelto') AND NEW.id_ente_verifica IS NULL THEN
            RAISE EXCEPTION 'RR-44: un reporte en estado % debe registrar el ente publico verificador',
                NEW.estado_operativo
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    IF NEW.estado_operativo = 'activo' THEN
        IF NEW.fecha_resolucion IS NULL
           OR CAST(COALESCE(NEW.fecha_prorroga, NEW.fecha_resolucion) AS DATE) < CURRENT_DATE THEN
            RAISE EXCEPTION 'RR-42: un reporte activo debe tener fecha de resolucion o prorroga vigente (>= fecha actual)'
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reporte_validar ON reporte_ruta;
CREATE TRIGGER trg_reporte_validar
    BEFORE INSERT OR UPDATE ON reporte_ruta
    FOR EACH ROW
    EXECUTE FUNCTION fn_reporte_validar();


-- =============================================================================
-- PROCEDIMIENTOS ALMACENADOS DE NEGOCIO (REQ-04, REQ-19, VA-02)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. [VA-02] / [REQ-04] / [RR-13] Finalizacion formal de un cronograma cultural
--    Dispara trg_cronograma_finalizar_actividades -> actividades Activa a Finalizada.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_finalizar_cronograma(
    p_id_cronograma NUMERIC(10,0)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado cronograma.estado_cronograma%TYPE;
BEGIN
    SELECT estado_cronograma
      INTO v_estado
      FROM cronograma
     WHERE id_cronograma = p_id_cronograma
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VA-02: el cronograma % no existe', p_id_cronograma
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado = 'Finalizado' THEN
        RAISE EXCEPTION 'RR-13: el cronograma % ya se encuentra Finalizado', p_id_cronograma
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE cronograma
       SET estado_cronograma = 'Finalizado'
     WHERE id_cronograma = p_id_cronograma;
END;
$$;


-- -----------------------------------------------------------------------------
-- 2. [VA-02] / [REQ-04] Cancelacion formal de una actividad cultural activa
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_cancelar_actividad(
    p_id_actividad NUMERIC(10,0)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado actividad.estado_actividad%TYPE;
BEGIN
    SELECT estado_actividad
      INTO v_estado
      FROM actividad
     WHERE id_actividad = p_id_actividad
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VA-02: la actividad % no existe', p_id_actividad
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado <> 'Activa' THEN
        RAISE EXCEPTION 'VA-02: solo se pueden cancelar actividades en estado Activa (estado actual: %)', v_estado
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE actividad
       SET estado_actividad = 'Cancelada'
     WHERE id_actividad = p_id_actividad;
END;
$$;


-- -----------------------------------------------------------------------------
-- 3. [REQ-19] / [RR-42] / [RR-44] Verificacion institucional de reporte preliminar
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_verificar_incidencia(
    p_id_reporte_ruta  NUMERIC(10,0),
    p_id_ente_verifica NUMERIC(10,0),
    p_fecha_resolucion TIMESTAMP,
    p_nivel_severidad  VARCHAR(7) DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado reporte_ruta.estado_operativo%TYPE;
BEGIN
    SELECT estado_operativo
      INTO v_estado
      FROM reporte_ruta
     WHERE id_reporte_ruta = p_id_reporte_ruta
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'REQ-19: el reporte de incidencia % no existe', p_id_reporte_ruta
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado <> 'preliminar' THEN
        RAISE EXCEPTION 'RR-44: solo se pueden verificar reportes en estado preliminar (estado actual: %)', v_estado
            USING ERRCODE = 'P0001';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM ente_publico WHERE id_ente_publico = p_id_ente_verifica
    ) THEN
        RAISE EXCEPTION 'RR-44: el ente publico verificador % no existe', p_id_ente_verifica
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE reporte_ruta
       SET estado_operativo = 'activo',
           id_ente_verifica = p_id_ente_verifica,
           fecha_resolucion = p_fecha_resolucion,
           nivel_severidad  = COALESCE(p_nivel_severidad, nivel_severidad)
     WHERE id_reporte_ruta = p_id_reporte_ruta;
END;
$$;


-- -----------------------------------------------------------------------------
-- 4. [REQ-19] / [RR-41] / [RR-42] Prorroga justificada de una incidencia activa
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_prorrogar_incidencia(
    p_id_reporte_ruta        NUMERIC(10,0),
    p_fecha_prorroga         TIMESTAMP,
    p_justificacion_prorroga TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado          reporte_ruta.estado_operativo%TYPE;
    v_prorroga_actual reporte_ruta.fecha_prorroga%TYPE;
BEGIN
    SELECT estado_operativo, fecha_prorroga
      INTO v_estado, v_prorroga_actual
      FROM reporte_ruta
     WHERE id_reporte_ruta = p_id_reporte_ruta
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'REQ-19: el reporte de incidencia % no existe', p_id_reporte_ruta
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado <> 'activo' THEN
        RAISE EXCEPTION 'RR-41: solo se pueden prorrogar reportes en estado activo (estado actual: %)', v_estado
            USING ERRCODE = 'P0001';
    END IF;

    IF p_justificacion_prorroga IS NULL OR btrim(p_justificacion_prorroga) = '' THEN
        RAISE EXCEPTION 'RR-41: la prorroga requiere una justificacion obligatoria'
            USING ERRCODE = 'P0001';
    END IF;

    IF v_prorroga_actual IS NOT NULL AND p_fecha_prorroga <= v_prorroga_actual THEN
        RAISE EXCEPTION 'RR-41: la nueva fecha de prorroga debe ser posterior a la prorroga vigente (%)' , v_prorroga_actual
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE reporte_ruta
       SET fecha_prorroga         = p_fecha_prorroga,
           justificacion_prorroga = btrim(p_justificacion_prorroga)
     WHERE id_reporte_ruta = p_id_reporte_ruta;
END;
$$;


-- -----------------------------------------------------------------------------
-- 5. [REQ-19] / [RR-44] / [RR-45] Cierre oficial de incidencia por ente publico
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_cerrar_incidencia(
    p_id_reporte_ruta NUMERIC(10,0),
    p_id_ente_cierra  NUMERIC(10,0)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado          reporte_ruta.estado_operativo%TYPE;
    v_fecha_deteccion reporte_ruta.fecha_deteccion%TYPE;
BEGIN
    SELECT estado_operativo, fecha_deteccion
      INTO v_estado, v_fecha_deteccion
      FROM reporte_ruta
     WHERE id_reporte_ruta = p_id_reporte_ruta
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'REQ-19: el reporte de incidencia % no existe', p_id_reporte_ruta
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado = 'resuelto' THEN
        RAISE EXCEPTION 'RR-45: el reporte de incidencia % ya se encuentra resuelto', p_id_reporte_ruta
            USING ERRCODE = 'P0001';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM ente_publico WHERE id_ente_publico = p_id_ente_cierra
    ) THEN
        RAISE EXCEPTION 'RR-45: el ente publico de cierre % no existe', p_id_ente_cierra
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE reporte_ruta
       SET estado_operativo = 'resuelto',
           id_ente_cierra   = p_id_ente_cierra,
           id_ente_verifica = COALESCE(id_ente_verifica, p_id_ente_cierra),
           fecha_resolucion = COALESCE(fecha_resolucion, GREATEST(v_fecha_deteccion, LOCALTIMESTAMP))
     WHERE id_reporte_ruta = p_id_reporte_ruta;
END;
$$;
