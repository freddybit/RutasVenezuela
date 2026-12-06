-- =============================================================================
-- RutasVenezuela - Plataforma de Rutas Turisticas y Culturales de Venezuela
-- Script: gabriel_bracho_triggers.sql  (PostgreSQL)
-- Autor: Gabriel Bracho
-- Contenido: funciones y triggers de integridad de las tablas a cargo de este
--            integrante (Modulos 1, 3, 6, 8, 9 y VA-01).
-- Dependencias: ejecutar despues de create.sql, alter.sql y
--               freddy_fernandez_triggers.sql.
-- =============================================================================


-- =============================================================================
-- BLOQUE 2.1: HITOS, CATEGORIAS, HORARIOS Y RUTAS TURISTICAS
-- Reglas cubiertas: [RR-05], [RR-06], [RR-15], [RR-19]
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. [RR-05] Un hito sin libre acceso debe tener al menos un horario en cuenta_con.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_hito_horario_obligatorio()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_ids           NUMERIC(10,0)[];
    v_id_hito       NUMERIC(10,0);
    v_libre_acceso  BOOLEAN;
    v_total         INTEGER;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_ids := ARRAY[NEW.id_hito];
    ELSIF TG_OP = 'DELETE' THEN
        v_ids := ARRAY[OLD.id_hito];
    ELSIF OLD.id_hito IS DISTINCT FROM NEW.id_hito THEN
        v_ids := ARRAY[OLD.id_hito, NEW.id_hito];
    ELSE
        v_ids := ARRAY[NEW.id_hito];
    END IF;

    FOREACH v_id_hito IN ARRAY v_ids
    LOOP
        CONTINUE WHEN v_id_hito IS NULL;

        SELECT libre_acceso
          INTO v_libre_acceso
          FROM hito
         WHERE id_hito = v_id_hito;

        -- Si el hito ya no existe (ej. DELETE CASCADE sobre hito), no aplica
        CONTINUE WHEN NOT FOUND;

        IF v_libre_acceso = FALSE THEN
            SELECT COUNT(*)
              INTO v_total
              FROM cuenta_con
             WHERE id_hito = v_id_hito;

            IF v_total < 1 THEN
                RAISE EXCEPTION '[RR-05] El hito % no es de libre acceso y debe tener al menos un horario asignado en cuenta_con.', v_id_hito;
            END IF;
        END IF;
    END LOOP;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_hito_horario_obligatorio ON hito;
CREATE CONSTRAINT TRIGGER trg_hito_horario_obligatorio
    AFTER INSERT OR UPDATE OF libre_acceso ON hito
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_hito_horario_obligatorio();

DROP TRIGGER IF EXISTS trg_cuenta_con_horario_obligatorio ON cuenta_con;
CREATE CONSTRAINT TRIGGER trg_cuenta_con_horario_obligatorio
    AFTER UPDATE OF id_hito OR DELETE ON cuenta_con
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_hito_horario_obligatorio();


-- -----------------------------------------------------------------------------
-- 2. [RR-06] Todo hito debe tener al menos una categoria tematica en hito_categoria.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_hito_categoria_obligatoria()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_ids       NUMERIC(10,0)[];
    v_id_hito   NUMERIC(10,0);
    v_total     INTEGER;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_ids := ARRAY[NEW.id_hito];
    ELSIF TG_OP = 'DELETE' THEN
        v_ids := ARRAY[OLD.id_hito];
    ELSIF OLD.id_hito IS DISTINCT FROM NEW.id_hito THEN
        v_ids := ARRAY[OLD.id_hito, NEW.id_hito];
    ELSE
        v_ids := ARRAY[NEW.id_hito];
    END IF;

    FOREACH v_id_hito IN ARRAY v_ids
    LOOP
        CONTINUE WHEN v_id_hito IS NULL;
        CONTINUE WHEN NOT EXISTS (SELECT 1 FROM hito WHERE id_hito = v_id_hito);

        SELECT COUNT(*)
          INTO v_total
          FROM hito_categoria
         WHERE id_hito = v_id_hito;

        IF v_total < 1 THEN
            RAISE EXCEPTION '[RR-06] Todo hito debe tener al menos una categoria tematica registrada (hito %).', v_id_hito;
        END IF;
    END LOOP;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_hito_categoria_obligatoria ON hito;
CREATE CONSTRAINT TRIGGER trg_hito_categoria_obligatoria
    AFTER INSERT ON hito
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_hito_categoria_obligatoria();

DROP TRIGGER IF EXISTS trg_hito_categoria_minimo ON hito_categoria;
CREATE CONSTRAINT TRIGGER trg_hito_categoria_minimo
    AFTER UPDATE OF id_hito OR DELETE ON hito_categoria
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_hito_categoria_obligatoria();


-- -----------------------------------------------------------------------------
-- 3. [RR-15] Toda ruta_turistica debe tener >= 2 hitos en conforma y >= 1 via
--            en se_despliega.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_ruta_composicion_minima()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_ids           NUMERIC(10,0)[];
    v_id_ruta       NUMERIC(10,0);
    v_total_hitos   INTEGER;
    v_total_vias    INTEGER;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_ids := ARRAY[NEW.id_ruta_turistica];
    ELSIF TG_OP = 'DELETE' THEN
        v_ids := ARRAY[OLD.id_ruta_turistica];
    ELSIF OLD.id_ruta_turistica IS DISTINCT FROM NEW.id_ruta_turistica THEN
        v_ids := ARRAY[OLD.id_ruta_turistica, NEW.id_ruta_turistica];
    ELSE
        v_ids := ARRAY[NEW.id_ruta_turistica];
    END IF;

    FOREACH v_id_ruta IN ARRAY v_ids
    LOOP
        CONTINUE WHEN v_id_ruta IS NULL;
        CONTINUE WHEN NOT EXISTS (SELECT 1 FROM ruta_turistica WHERE id_ruta_turistica = v_id_ruta);

        SELECT COUNT(*)
          INTO v_total_hitos
          FROM conforma
         WHERE id_ruta_turistica = v_id_ruta;

        IF v_total_hitos < 2 THEN
            RAISE EXCEPTION '[RR-15] La ruta turistica % debe estar conformada por al menos 2 hitos (actual: %).', v_id_ruta, v_total_hitos;
        END IF;

        SELECT COUNT(*)
          INTO v_total_vias
          FROM se_despliega
         WHERE id_ruta_turistica = v_id_ruta;

        IF v_total_vias < 1 THEN
            RAISE EXCEPTION '[RR-15] La ruta turistica % debe desplegarse sobre al menos una via en se_despliega.', v_id_ruta;
        END IF;
    END LOOP;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_ruta_composicion_minima ON ruta_turistica;
CREATE CONSTRAINT TRIGGER trg_ruta_composicion_minima
    AFTER INSERT ON ruta_turistica
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_ruta_composicion_minima();

DROP TRIGGER IF EXISTS trg_conforma_composicion_minima ON conforma;
CREATE CONSTRAINT TRIGGER trg_conforma_composicion_minima
    AFTER UPDATE OF id_ruta_turistica OR DELETE ON conforma
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_ruta_composicion_minima();

DROP TRIGGER IF EXISTS trg_se_despliega_composicion_minima ON se_despliega;
CREATE CONSTRAINT TRIGGER trg_se_despliega_composicion_minima
    AFTER UPDATE OF id_ruta_turistica OR DELETE ON se_despliega
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_ruta_composicion_minima();


-- -----------------------------------------------------------------------------
-- 4. [RR-17] / [RR-19] Secuencia unificada de hitos (conforma) y paradas (usa)
--            dentro de una ruta: sin colisiones ni saltos desde 1 hasta N.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_conforma_orden_consecutivo()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_ids           NUMERIC(10,0)[];
    v_id_ruta       NUMERIC(10,0);
    v_total_hitos   INTEGER;
    v_total_paradas INTEGER;
    v_total         INTEGER;
    v_max_hito      NUMERIC(4,0);
    v_max_parada    NUMERIC(4,0);
    v_max_orden     NUMERIC(4,0);
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_ids := ARRAY[NEW.id_ruta_turistica];
    ELSIF TG_OP = 'DELETE' THEN
        v_ids := ARRAY[OLD.id_ruta_turistica];
    ELSIF OLD.id_ruta_turistica IS DISTINCT FROM NEW.id_ruta_turistica THEN
        v_ids := ARRAY[OLD.id_ruta_turistica, NEW.id_ruta_turistica];
    ELSE
        v_ids := ARRAY[NEW.id_ruta_turistica];
    END IF;

    FOREACH v_id_ruta IN ARRAY v_ids
    LOOP
        CONTINUE WHEN v_id_ruta IS NULL;
        CONTINUE WHEN NOT EXISTS (SELECT 1 FROM ruta_turistica WHERE id_ruta_turistica = v_id_ruta);

        IF EXISTS (
            SELECT 1
              FROM conforma c
              JOIN usa u
                ON u.id_ruta_turistica = c.id_ruta_turistica
               AND u.orden_parada = c.orden
             WHERE c.id_ruta_turistica = v_id_ruta
        ) THEN
            RAISE EXCEPTION '[RR-17] La ruta % tiene colision de posicion entre un hito (conforma.orden) y una parada (usa.orden_parada).', v_id_ruta;
        END IF;

        SELECT COUNT(*), COALESCE(MAX(orden), 0)
          INTO v_total_hitos, v_max_hito
          FROM conforma
         WHERE id_ruta_turistica = v_id_ruta;

        SELECT COUNT(*), COALESCE(MAX(orden_parada), 0)
          INTO v_total_paradas, v_max_parada
          FROM usa
         WHERE id_ruta_turistica = v_id_ruta;

        v_total := v_total_hitos + v_total_paradas;
        v_max_orden := GREATEST(v_max_hito, v_max_parada);

        IF v_total > 0 AND v_max_orden <> v_total THEN
            RAISE EXCEPTION '[RR-19] El orden combinado de hitos y paradas en la ruta % debe ser consecutivo desde 1 sin saltos (elementos: %, orden maximo: %).', v_id_ruta, v_total, v_max_orden;
        END IF;
    END LOOP;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_conforma_orden_consecutivo ON conforma;
CREATE CONSTRAINT TRIGGER trg_conforma_orden_consecutivo
    AFTER INSERT OR UPDATE OF id_ruta_turistica, orden OR DELETE ON conforma
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_conforma_orden_consecutivo();

-- Guardia de rutas institucionales: solo administrador/app puede crear o editar rutas fijas (id_visitante_creador IS NULL)
CREATE OR REPLACE FUNCTION fn_validar_ruta_creador_visitante()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF pg_has_role(current_user, 'rv_visitante', 'USAGE')
       AND NOT pg_has_role(current_user, 'rv_administrador', 'USAGE')
       AND NOT pg_has_role(current_user, 'rv_app', 'USAGE')
       AND NEW.id_visitante_creador IS NULL THEN
        RAISE EXCEPTION 'Un visitante no tiene permiso para crear ni modificar rutas fijas institucionales (id_visitante_creador obligatorio).';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_ruta_creador_visitante ON ruta_turistica;
CREATE TRIGGER trg_validar_ruta_creador_visitante
    BEFORE INSERT OR UPDATE OF id_visitante_creador ON ruta_turistica
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_ruta_creador_visitante();

    -- =============================================================================
-- BLOQUE 2.2: CREDENCIALES DIGITALES, RECORRIDOS Y EVALUACIONES
-- Reglas cubiertas: [RR-18], [RR-32], [RR-35], [RR-36], [RR-37],
--                   [RR-47], [RR-51]
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 5. [RR-32], [RR-35], [RR-36], [RR-37] Validacion integral de Credencial_Digital
--    - [RR-32] Credencial de hito solo si libre_acceso = FALSE.
--    - [RR-35] Validador debe ser Comercio o Guia; si es de experiencia, debe
--              ser el guia que la dirige o el comercio que la promueve.
--    - [RR-36] Canje de hito dentro del horario del dia de la semana en
--              cuenta_con + horario (o en la fecha especial).
--    - [RR-37] Credencial de experiencia <= cupo_maximo_por_grupo y
--              fecha_credencial dentro de [fecha_activacion, fecha_vencimiento].
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_credencial_digital()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_libre_acceso      BOOLEAN;
    v_cupo_maximo       NUMERIC(4,0);
    v_fecha_activacion  TIMESTAMP;
    v_fecha_vencimiento TIMESTAMP;
    v_id_guia_exp       NUMERIC(10,0);
    v_id_comercio_exp   NUMERIC(10,0);
    v_dia_es            VARCHAR(15);
    v_tiene_especial    BOOLEAN;
    v_horario_valido    BOOLEAN;
BEGIN
    -- [RR-32] Si es credencial de hito, el hito no puede ser de libre acceso
    IF NEW.id_hito IS NOT NULL THEN
        SELECT libre_acceso
          INTO v_libre_acceso
          FROM hito
         WHERE id_hito = NEW.id_hito;

        IF v_libre_acceso = TRUE THEN
            RAISE EXCEPTION '[RR-32] No se puede emitir una credencial digital para el hito % porque es de libre acceso.', NEW.id_hito;
        END IF;
    END IF;

    -- [RR-37] Si es credencial de experiencia, validar cupo y vigencia
    IF NEW.id_experiencia_turistica IS NOT NULL THEN
        SELECT cupo_maximo_por_grupo, fecha_activacion, fecha_vencimiento, id_guia, id_comercio
          INTO v_cupo_maximo, v_fecha_activacion, v_fecha_vencimiento, v_id_guia_exp, v_id_comercio_exp
          FROM experiencia_turistica
         WHERE id_experiencia_turistica = NEW.id_experiencia_turistica;

        IF NEW.cantidad_beneficiarios > v_cupo_maximo THEN
            RAISE EXCEPTION '[RR-37] La cantidad de beneficiarios (%) supera el cupo maximo por grupo (%) de la experiencia %.',
                NEW.cantidad_beneficiarios, v_cupo_maximo, NEW.id_experiencia_turistica;
        END IF;

        IF CAST(NEW.fecha_credencial AS DATE) < CAST(v_fecha_activacion AS DATE)
           OR CAST(NEW.fecha_credencial AS DATE) > CAST(v_fecha_vencimiento AS DATE) THEN
            RAISE EXCEPTION '[RR-37] La fecha de la credencial (%) esta fuera de la vigencia de la experiencia (% a %).',
                CAST(NEW.fecha_credencial AS DATE), CAST(v_fecha_activacion AS DATE), CAST(v_fecha_vencimiento AS DATE);
        END IF;
    END IF;

    -- Validaciones al momento del canje (id_perfil_valida y fecha_hora_canje NOT NULL)
    IF NEW.id_perfil_valida IS NOT NULL THEN
        -- [RR-35] El validador debe ser un Guia o un Comercio
        IF NOT EXISTS (SELECT 1 FROM guia WHERE id_perfil = NEW.id_perfil_valida)
           AND NOT EXISTS (SELECT 1 FROM comercio WHERE id_perfil = NEW.id_perfil_valida) THEN
            RAISE EXCEPTION '[RR-35] El perfil % no corresponde a un guia ni a un comercio autorizado para validar credenciales.', NEW.id_perfil_valida;
        END IF;

        -- [RR-35] Si es de experiencia, solo la valida su guia o su comercio
        IF NEW.id_experiencia_turistica IS NOT NULL THEN
            IF NOT EXISTS (
                SELECT 1 FROM guia
                 WHERE id_guia = v_id_guia_exp AND id_perfil = NEW.id_perfil_valida
            ) AND NOT EXISTS (
                SELECT 1 FROM comercio
                 WHERE id_comercio = v_id_comercio_exp AND id_perfil = NEW.id_perfil_valida
            ) THEN
                RAISE EXCEPTION '[RR-35] El perfil % no es el guia ni el comercio responsable de la experiencia %.',
                    NEW.id_perfil_valida, NEW.id_experiencia_turistica;
            END IF;
        END IF;

        -- [RR-36] Si es de hito, la hora de canje debe caer dentro del horario del hito ese dia
        IF NEW.id_hito IS NOT NULL THEN
            v_dia_es := CASE EXTRACT(DOW FROM NEW.fecha_credencial)
                WHEN 0 THEN 'domingo'
                WHEN 1 THEN 'lunes'
                WHEN 2 THEN 'martes'
                WHEN 3 THEN 'miércoles'
                WHEN 4 THEN 'jueves'
                WHEN 5 THEN 'viernes'
                WHEN 6 THEN 'sábado'
            END;

            SELECT EXISTS (
                SELECT 1
                  FROM cuenta_con cc
                 WHERE cc.id_hito = NEW.id_hito
                   AND cc.dia_especial = TRUE
                   AND CAST(cc.fecha AS DATE) = CAST(NEW.fecha_credencial AS DATE)
            ) INTO v_tiene_especial;

            SELECT EXISTS (
                SELECT 1
                  FROM cuenta_con cc
                  JOIN horario ho ON ho.id_horario = cc.id_horario
                 WHERE cc.id_hito = NEW.id_hito
                   AND (
                       (v_tiene_especial = TRUE
                           AND cc.dia_especial = TRUE
                           AND CAST(cc.fecha AS DATE) = CAST(NEW.fecha_credencial AS DATE))
                       OR
                       (v_tiene_especial = FALSE
                           AND cc.dia_especial = FALSE
                           AND ho.dia_semana = v_dia_es)
                   )
                   AND CAST(NEW.fecha_hora_canje AS TIME) BETWEEN CAST(ho.hora_apertura AS TIME) AND CAST(ho.hora_cierre AS TIME)
            ) INTO v_horario_valido;

            IF NOT v_horario_valido THEN
                RAISE EXCEPTION '[RR-36] La hora de canje (%) esta fuera del horario autorizado del hito % para la fecha %.',
                    CAST(NEW.fecha_hora_canje AS TIME), NEW.id_hito, CAST(NEW.fecha_credencial AS DATE);
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_credencial_digital ON credencial_digital;
CREATE TRIGGER trg_validar_credencial_digital
    BEFORE INSERT OR UPDATE ON credencial_digital
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_credencial_digital();


-- -----------------------------------------------------------------------------
-- 6. [RR-47] Un recorrido completado exige un paso valido del visitante en cada
--            hito de la ruta, con fecha_paso <= fecha_completado.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_recorrido_completado()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_hitos_faltantes INTEGER;
BEGIN
    IF NEW.completado = TRUE THEN
        SELECT COUNT(*)
          INTO v_hitos_faltantes
          FROM conforma c
         WHERE c.id_ruta_turistica = NEW.id_ruta_turistica
           AND NOT EXISTS (
               SELECT 1
                 FROM paso p
                WHERE p.id_visitante = NEW.id_visitante
                  AND p.id_hito = c.id_hito
                  AND p.validado = TRUE
                  AND CAST(p.fecha_paso AS DATE) <= CAST(NEW.fecha_completado AS DATE)
           );

        IF v_hitos_faltantes > 0 THEN
            RAISE EXCEPTION '[RR-47] No se puede marcar como completado el recorrido de la ruta %: al visitante % le faltan % hitos con sello valido antes de %.',
                NEW.id_ruta_turistica, NEW.id_visitante, v_hitos_faltantes, NEW.fecha_completado;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_recorrido_completado ON recorrido;
CREATE TRIGGER trg_validar_recorrido_completado
    BEFORE INSERT OR UPDATE OF completado, fecha_completado, id_ruta_turistica, id_visitante ON recorrido
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_recorrido_completado();


-- -----------------------------------------------------------------------------
-- 7. [RR-18] Mantenimiento automatico del contador ruta_turistica.recorridos_realizados
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_actualizar_recorridos_realizados()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.completado = TRUE THEN
            UPDATE ruta_turistica
               SET recorridos_realizados = recorridos_realizados + 1
             WHERE id_ruta_turistica = NEW.id_ruta_turistica;
        END IF;
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.id_ruta_turistica IS DISTINCT FROM NEW.id_ruta_turistica THEN
            IF OLD.completado = TRUE THEN
                UPDATE ruta_turistica
                   SET recorridos_realizados = GREATEST(recorridos_realizados - 1, 0)
                 WHERE id_ruta_turistica = OLD.id_ruta_turistica;
            END IF;
            IF NEW.completado = TRUE THEN
                UPDATE ruta_turistica
                   SET recorridos_realizados = recorridos_realizados + 1
                 WHERE id_ruta_turistica = NEW.id_ruta_turistica;
            END IF;
        ELSE
            IF OLD.completado = FALSE AND NEW.completado = TRUE THEN
                UPDATE ruta_turistica
                   SET recorridos_realizados = recorridos_realizados + 1
                 WHERE id_ruta_turistica = NEW.id_ruta_turistica;
            ELSIF OLD.completado = TRUE AND NEW.completado = FALSE THEN
                UPDATE ruta_turistica
                   SET recorridos_realizados = GREATEST(recorridos_realizados - 1, 0)
                 WHERE id_ruta_turistica = NEW.id_ruta_turistica;
            END IF;
        END IF;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        IF OLD.completado = TRUE THEN
            UPDATE ruta_turistica
               SET recorridos_realizados = GREATEST(recorridos_realizados - 1, 0)
             WHERE id_ruta_turistica = OLD.id_ruta_turistica;
        END IF;
        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_actualizar_recorridos_realizados ON recorrido;
CREATE TRIGGER trg_actualizar_recorridos_realizados
    AFTER INSERT OR UPDATE OF completado, id_ruta_turistica OR DELETE ON recorrido
    FOR EACH ROW
    EXECUTE FUNCTION fn_actualizar_recorridos_realizados();


-- -----------------------------------------------------------------------------
-- 8. [RR-51] Un visitante solo evalua una ruta que completo o un hito por el
--            que registro su paso valido (y maximo una resena por destino).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_evaluacion_experiencia()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.id_ruta_turistica IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
              FROM recorrido r
             WHERE r.id_visitante = NEW.id_visitante
               AND r.id_ruta_turistica = NEW.id_ruta_turistica
               AND r.completado = TRUE
        ) THEN
            RAISE EXCEPTION '[RR-51] El visitante % no puede evaluar la ruta % porque no la ha completado.',
                NEW.id_visitante, NEW.id_ruta_turistica;
        END IF;

        IF TG_OP = 'INSERT' AND EXISTS (
            SELECT 1
              FROM evaluacion_experiencia e
             WHERE e.id_visitante = NEW.id_visitante
               AND e.id_ruta_turistica = NEW.id_ruta_turistica
        ) THEN
            RAISE EXCEPTION '[RR-51] El visitante % ya emitio una evaluacion para la ruta %.',
                NEW.id_visitante, NEW.id_ruta_turistica;
        END IF;
    END IF;

    IF NEW.id_hito IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
              FROM paso p
             WHERE p.id_visitante = NEW.id_visitante
               AND p.id_hito = NEW.id_hito
               AND p.validado = TRUE
        ) THEN
            RAISE EXCEPTION '[RR-51] El visitante % no puede evaluar el hito % porque no tiene un sello presencial valido en el.',
                NEW.id_visitante, NEW.id_hito;
        END IF;

        IF TG_OP = 'INSERT' AND EXISTS (
            SELECT 1
              FROM evaluacion_experiencia e
             WHERE e.id_visitante = NEW.id_visitante
               AND e.id_hito = NEW.id_hito
        ) THEN
            RAISE EXCEPTION '[RR-51] El visitante % ya emitio una evaluacion para el hito %.',
                NEW.id_visitante, NEW.id_hito;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_evaluacion_experiencia ON evaluacion_experiencia;
CREATE TRIGGER trg_validar_evaluacion_experiencia
    BEFORE INSERT OR UPDATE OF id_visitante, id_hito, id_ruta_turistica ON evaluacion_experiencia
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_evaluacion_experiencia();

    -- =============================================================================
-- BLOQUE 2.3: PASAPORTE TURISTICO DIGITAL, RANGOS E INSIGNIAS (VA-01)
-- Reglas cubiertas: [RR-62], [RR-63], [RR-64], [RR-67]
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 9. Funcion auxiliar central de recalculo de rango y logros de un visitante
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_recalcular_pasaporte_visitante(p_id_visitante NUMERIC(10,0))
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_id_pasaporte      NUMERIC(10,0);
    v_total_sellos      INTEGER;
    v_nuevo_rango       NUMERIC(10,0);
BEGIN
    SELECT id_pasaporte_turistico
      INTO v_id_pasaporte
      FROM pasaporte_turistico
     WHERE id_visitante = p_id_visitante;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    -- [RR-64] Contar sellos presenciales validados del visitante
    SELECT COUNT(*)
      INTO v_total_sellos
      FROM paso
     WHERE id_visitante = p_id_visitante
       AND validado = TRUE;

    -- [RR-64] Obtener el rango de mayor exigencia que no supera los sellos validos
    SELECT id_rango_explorador
      INTO v_nuevo_rango
      FROM rango_explorador
     WHERE sellos_minimos <= v_total_sellos
     ORDER BY sellos_minimos DESC
     LIMIT 1;

    UPDATE pasaporte_turistico
       SET id_rango_explorador = v_nuevo_rango
     WHERE id_pasaporte_turistico = v_id_pasaporte
       AND id_rango_explorador IS DISTINCT FROM v_nuevo_rango;

    -- [RR-67] Otorgar insignias por categoria cuya condicion ya se cumple
    INSERT INTO logro (id_pasaporte_turistico, id_insignia_turistica, fecha_obtencion)
    SELECT v_id_pasaporte, i.id_insignia_turistica, CURRENT_TIMESTAMP
      FROM insignia_turistica i
     WHERE i.tipo_regla = 'categoría'
       AND NOT EXISTS (
           SELECT 1
             FROM logro l
            WHERE l.id_pasaporte_turistico = v_id_pasaporte
              AND l.id_insignia_turistica = i.id_insignia_turistica
       )
       AND (
           SELECT COUNT(DISTINCT p.id_hito)
             FROM paso p
             JOIN hito_categoria hc ON hc.id_hito = p.id_hito
            WHERE p.id_visitante = p_id_visitante
              AND p.validado = TRUE
              AND hc.categoria = i.categoria_requerida
       ) >= i.cantidad_sellos;

    -- [RR-67] Otorgar insignias por ruta completada
    INSERT INTO logro (id_pasaporte_turistico, id_insignia_turistica, fecha_obtencion)
    SELECT v_id_pasaporte, i.id_insignia_turistica, CURRENT_TIMESTAMP
      FROM insignia_turistica i
     WHERE i.tipo_regla = 'ruta'
       AND NOT EXISTS (
           SELECT 1
             FROM logro l
            WHERE l.id_pasaporte_turistico = v_id_pasaporte
              AND l.id_insignia_turistica = i.id_insignia_turistica
       )
       AND EXISTS (
           SELECT 1
             FROM recorrido r
            WHERE r.id_visitante = p_id_visitante
              AND r.id_ruta_turistica = i.id_ruta_turistica
              AND r.completado = TRUE
       );

    -- [RR-67] Revocar logros si un sello fue invalidado por auditoria o una ruta
    --         dejo de estar completada (equivalencia estricta <->)
    DELETE FROM logro l
     WHERE l.id_pasaporte_turistico = v_id_pasaporte
       AND NOT EXISTS (
           SELECT 1
             FROM insignia_turistica i
            WHERE i.id_insignia_turistica = l.id_insignia_turistica
              AND (
                  (i.tipo_regla = 'categoría' AND (
                      SELECT COUNT(DISTINCT p.id_hito)
                        FROM paso p
                        JOIN hito_categoria hc ON hc.id_hito = p.id_hito
                       WHERE p.id_visitante = p_id_visitante
                         AND p.validado = TRUE
                         AND hc.categoria = i.categoria_requerida
                  ) >= i.cantidad_sellos)
                  OR
                  (i.tipo_regla = 'ruta' AND EXISTS (
                      SELECT 1
                        FROM recorrido r
                       WHERE r.id_visitante = p_id_visitante
                         AND r.id_ruta_turistica = i.id_ruta_turistica
                         AND r.completado = TRUE
                  ))
              )
       );
END;
$$;


-- -----------------------------------------------------------------------------
-- 10. [RR-62] y [RR-63] Apertura automatica del pasaporte al registrar visitante
--     y sincronizacion de estado activo/inactivo entre cuenta y pasaporte.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_gestionar_pasaporte_visitante()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_codigo        VARCHAR(20);
    v_rango_inicial NUMERIC(10,0);
BEGIN
    IF TG_OP = 'INSERT' THEN
        -- Solo crea pasaporte automaticamente si la aplicacion o carga inicial
        -- aun no lo ha insertado explicitamente en la misma transaccion
        IF NOT EXISTS (
            SELECT 1 FROM pasaporte_turistico WHERE id_visitante = NEW.id_visitante
        ) THEN
            v_codigo := 'RV-P-' || LPAD(NEW.id_visitante::TEXT, 6, '0');

            SELECT id_rango_explorador
              INTO v_rango_inicial
              FROM rango_explorador
             WHERE sellos_minimos = 0
             LIMIT 1;

            INSERT INTO pasaporte_turistico (
                codigo_pasaporte,
                fecha_apertura,
                estado_pasaporte,
                id_visitante,
                id_rango_explorador
            ) VALUES (
                v_codigo,
                CURRENT_TIMESTAMP,
                NEW.estado_cuenta,
                NEW.id_visitante,
                v_rango_inicial
            );
        END IF;

        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.estado_cuenta IS DISTINCT FROM OLD.estado_cuenta THEN
            UPDATE pasaporte_turistico
               SET estado_pasaporte = NEW.estado_cuenta
             WHERE id_visitante = NEW.id_visitante;
        END IF;

        RETURN NEW;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_gestionar_pasaporte_visitante ON visitante;
CREATE TRIGGER trg_gestionar_pasaporte_visitante
    AFTER INSERT OR UPDATE OF estado_cuenta ON visitante
    FOR EACH ROW
    EXECUTE FUNCTION fn_gestionar_pasaporte_visitante();


-- [RR-63] Garantizar que estado_pasaporte no se desincronice de visitante.estado_cuenta
CREATE OR REPLACE FUNCTION fn_validar_estado_pasaporte()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado_cuenta VARCHAR(8);
BEGIN
    SELECT estado_cuenta
      INTO v_estado_cuenta
      FROM visitante
     WHERE id_visitante = NEW.id_visitante;

    IF FOUND AND NEW.estado_pasaporte <> v_estado_cuenta THEN
        RAISE EXCEPTION '[RR-63] El estado del pasaporte (%) debe coincidir con el estado de la cuenta del visitante (%).',
            NEW.estado_pasaporte, v_estado_cuenta;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_estado_pasaporte ON pasaporte_turistico;
CREATE TRIGGER trg_validar_estado_pasaporte
    BEFORE INSERT OR UPDATE OF estado_pasaporte, id_visitante ON pasaporte_turistico
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_estado_pasaporte();


-- -----------------------------------------------------------------------------
-- 11. Triggers disparadores sobre Paso y Recorrido para actualizar rango y logros
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_trg_paso_actualizar_pasaporte()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM fn_recalcular_pasaporte_visitante(OLD.id_visitante);
        RETURN OLD;
    ELSE
        IF TG_OP = 'UPDATE' AND OLD.id_visitante <> NEW.id_visitante THEN
            PERFORM fn_recalcular_pasaporte_visitante(OLD.id_visitante);
        END IF;
        PERFORM fn_recalcular_pasaporte_visitante(NEW.id_visitante);
        RETURN NEW;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_paso_actualizar_pasaporte ON paso;
CREATE TRIGGER trg_paso_actualizar_pasaporte
    AFTER INSERT OR UPDATE OF validado, id_hito, id_visitante OR DELETE ON paso
    FOR EACH ROW
    EXECUTE FUNCTION fn_trg_paso_actualizar_pasaporte();


CREATE OR REPLACE FUNCTION fn_trg_recorrido_actualizar_pasaporte()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM fn_recalcular_pasaporte_visitante(OLD.id_visitante);
        RETURN OLD;
    ELSE
        IF TG_OP = 'UPDATE' AND OLD.id_visitante <> NEW.id_visitante THEN
            PERFORM fn_recalcular_pasaporte_visitante(OLD.id_visitante);
        END IF;
        PERFORM fn_recalcular_pasaporte_visitante(NEW.id_visitante);
        RETURN NEW;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_recorrido_actualizar_pasaporte ON recorrido;
CREATE TRIGGER trg_recorrido_actualizar_pasaporte
    AFTER INSERT OR UPDATE OF completado, id_ruta_turistica, id_visitante OR DELETE ON recorrido
    FOR EACH ROW
    EXECUTE FUNCTION fn_trg_recorrido_actualizar_pasaporte();


-- =============================================================================
-- BLOQUE 2.4: PROCEDIMIENTOS ALMACENADOS DE OPERACION (REQ-17, REQ-20, VA-01)
-- Procedimientos almacenados: sp_auditar_sello_paso,
-- sp_canjear_credencial_digital, sp_cerrar_recorrido_ruta.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 12. [REQ-20] / [VA-01] Auditoria antifraude sobre un sello presencial (paso)
--     Dispara trg_paso_actualizar_pasaporte -> fn_recalcular_pasaporte_visitante().
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_auditar_sello_paso(
    p_id_paso   NUMERIC(10,0),
    p_validado  BOOLEAN
)
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE paso
       SET validado = p_validado
     WHERE id_paso = p_id_paso;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El sello presencial % no existe en paso.', p_id_paso;
    END IF;
END;
$$;


-- -----------------------------------------------------------------------------
-- 13. [REQ-17] Canje atomico de credencial digital en punto de control
--     Valida estado 'emitido' y dispara CHECK + trg_validar_credencial_digital.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_canjear_credencial_digital(
    p_codigo_credencial VARCHAR(20),
    p_id_perfil_valida  NUMERIC(10,0),
    p_fecha_hora_canje  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_credencial NUMERIC(10,0);
    v_estado_actual VARCHAR(9);
BEGIN
    SELECT id_credencial_digital, estado_pase
      INTO v_id_credencial, v_estado_actual
      FROM credencial_digital
     WHERE codigo_credencial = p_codigo_credencial
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'La credencial digital % no existe.', p_codigo_credencial;
    END IF;

    IF v_estado_actual <> 'emitido' THEN
        RAISE EXCEPTION '[RR-34] La credencial % no puede canjearse porque su estado actual es %.',
            p_codigo_credencial, v_estado_actual;
    END IF;

    UPDATE credencial_digital
       SET estado_pase = 'canjeado',
           id_perfil_valida = p_id_perfil_valida,
           fecha_hora_canje = p_fecha_hora_canje
     WHERE id_credencial_digital = v_id_credencial;
END;
$$;


-- -----------------------------------------------------------------------------
-- 14. [REQ-20] / [RR-47] / [RR-18] Cierre de recorrido turistico de un visitante
--     Exige todos los sellos validos de la ruta y actualiza contador e insignias.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_cerrar_recorrido_ruta(
    p_id_visitante      NUMERIC(10,0),
    p_id_ruta_turistica NUMERIC(10,0),
    p_fecha_completado  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_recorrido  NUMERIC(10,0);
    v_completado    BOOLEAN;
BEGIN
    SELECT id_recorrido, completado
      INTO v_id_recorrido, v_completado
      FROM recorrido
     WHERE id_visitante = p_id_visitante
       AND id_ruta_turistica = p_id_ruta_turistica
       FOR UPDATE;

    IF FOUND THEN
        IF v_completado = TRUE THEN
            RAISE EXCEPTION '[RR-46] El recorrido de la ruta % para el visitante % ya se encuentra completado.',
                p_id_ruta_turistica, p_id_visitante;
        END IF;

        UPDATE recorrido
           SET completado = TRUE,
               fecha_completado = p_fecha_completado
         WHERE id_recorrido = v_id_recorrido;
    ELSE
        INSERT INTO recorrido (id_visitante, id_ruta_turistica, fecha_completado, completado)
        VALUES (p_id_visitante, p_id_ruta_turistica, p_fecha_completado, TRUE);
    END IF;
END;
$$;