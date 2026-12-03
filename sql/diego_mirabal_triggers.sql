-- =============================================================================
-- RutasVenezuela - Plataforma de Rutas Turisticas y Culturales de Venezuela
-- Script: diego_mirabal_triggers.sql  (PostgreSQL / PL/pgSQL)
-- Autor: Diego Mirabal
-- Contenido: reglas de integridad de las tablas a cargo de este integrante
--            (Modulos 1, 2, 3, 4, 9 y VA-03 Administrador de datos maestros)
--            que no se pueden expresar con PK, UNIQUE, FK o CHECK, y las
--            funciones y procedimientos de [REQ-33].
--
--   RR-01  Todo Estado se divide en al menos un municipio.
--   RR-21  Toda via tiene al menos un modo de recorrido permitido.
--   RR-23  Toda parada de transporte tiene al menos un horario (funciona).
--   RR-25  Una parada cuya via tiene cierre total no puede estar activa.
--          Transicion automatica: si la via pasa a cierre total, sus paradas
--          activas pasan a 'en mantenimiento'.
--   RR-52  Cada Perfil pertenece a exactamente un actor (visitante, guia,
--          comercio, ente publico o administrador).
--   RR-69  La cedula o pasaporte de un administrador no puede ser la de un
--          visitante.
--   VA-03  La cedula o pasaporte de un administrador no se modifica.
--   VA-03  No se puede eliminar un estado, municipio o parroquia con hitos.
--   REQ-33 fn_registrar_administrador, sp_actualizar_administrador,
--          sp_eliminar_administrador.
--   VA-03  sp_eliminar_municipio, sp_eliminar_estado (borran la division
--          territorial completa en una sola transaccion si no tiene hitos).
--
-- Las restricciones RR-03, RR-14, RR-20, RR-22, RR-24, RR-26, RR-27, RR-59,
-- RR-60 y RR-68 ya estan implementadas como CHECK/UNIQUE en create.sql.
--
-- RR-52 y RR-69 son reglas de Perfil y Administrador (tablas de este
-- integrante), pero tambien se disparan desde visitante, guia, comercio y
-- ente_publico, porque un cambio en esas tablas puede violarlas. Los scripts
-- de los otros integrantes no se modifican.
--
-- Orden de ejecucion: create.sql -> alter.sql -> insert.sql ->
--                     freddy_fernandez_triggers.sql -> gabriel_bracho_triggers.sql ->
--                     este script -> scripts de seguridad
-- Idempotente: se puede ejecutar varias veces.
-- Todas las excepciones usan ERRCODE 'P0001' y un mensaje que empieza con el
-- codigo de la regla, para que la aplicacion pueda mostrarlo al usuario.
-- =============================================================================


-- =============================================================================
-- RR-01: Todo Estado se divide en al menos un municipio.
-- Se verifica al confirmar la transaccion (DEFERRABLE INITIALLY DEFERRED) para
-- poder registrar el estado y su primer municipio en la misma transaccion.
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_validar_estado_con_municipio()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_estado estado.id_estado%TYPE;
BEGIN
    IF TG_TABLE_NAME = 'estado' THEN
        v_id_estado := NEW.id_estado;
    ELSE
        -- municipio: el estado que pierde el municipio (DELETE o cambio de estado)
        IF TG_OP = 'UPDATE' AND OLD.id_estado = NEW.id_estado THEN
            RETURN NULL;
        END IF;
        v_id_estado := OLD.id_estado;
    END IF;

    -- Si el estado ya no existe (se elimino en la misma transaccion), no aplica.
    IF NOT EXISTS (SELECT 1 FROM estado WHERE id_estado = v_id_estado) THEN
        RETURN NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM municipio WHERE id_estado = v_id_estado) THEN
        RAISE EXCEPTION '[RR-01] El estado % debe tener al menos un municipio.', v_id_estado
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_estado_con_municipio ON estado;
CREATE CONSTRAINT TRIGGER trg_estado_con_municipio
    AFTER INSERT ON estado
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_estado_con_municipio();

DROP TRIGGER IF EXISTS trg_municipio_estado_no_vacio ON municipio;
CREATE CONSTRAINT TRIGGER trg_municipio_estado_no_vacio
    AFTER UPDATE OF id_estado OR DELETE ON municipio
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_estado_con_municipio();


-- =============================================================================
-- RR-21: Toda via tiene al menos un modo de recorrido permitido.
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_validar_via_con_modo()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_via infraestructura_fisica.id_infraestructura_fisica%TYPE;
BEGIN
    IF TG_TABLE_NAME = 'infraestructura_fisica' THEN
        v_id_via := NEW.id_infraestructura_fisica;
    ELSE
        -- infraestructura_modo: la via que pierde el modo
        IF TG_OP = 'UPDATE'
           AND OLD.id_infraestructura_fisica = NEW.id_infraestructura_fisica THEN
            RETURN NULL;
        END IF;
        v_id_via := OLD.id_infraestructura_fisica;
    END IF;

    -- Si la via se elimino (ON DELETE CASCADE borra sus modos), no aplica.
    IF NOT EXISTS (SELECT 1 FROM infraestructura_fisica
                    WHERE id_infraestructura_fisica = v_id_via) THEN
        RETURN NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM infraestructura_modo
                    WHERE id_infraestructura_fisica = v_id_via) THEN
        RAISE EXCEPTION '[RR-21] La via % debe tener al menos un modo de recorrido permitido.', v_id_via
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_via_con_modo ON infraestructura_fisica;
CREATE CONSTRAINT TRIGGER trg_via_con_modo
    AFTER INSERT ON infraestructura_fisica
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_via_con_modo();

DROP TRIGGER IF EXISTS trg_modo_via_no_vacia ON infraestructura_modo;
CREATE CONSTRAINT TRIGGER trg_modo_via_no_vacia
    AFTER UPDATE OF id_infraestructura_fisica OR DELETE ON infraestructura_modo
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_via_con_modo();


-- =============================================================================
-- RR-23: Toda parada de transporte tiene al menos un horario de funcionamiento.
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_validar_parada_con_horario()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_parada parada_transporte.id_parada_transporte%TYPE;
BEGIN
    IF TG_TABLE_NAME = 'parada_transporte' THEN
        v_id_parada := NEW.id_parada_transporte;
    ELSE
        -- funciona: la parada que pierde el horario
        IF TG_OP = 'UPDATE'
           AND OLD.id_parada_transporte = NEW.id_parada_transporte THEN
            RETURN NULL;
        END IF;
        v_id_parada := OLD.id_parada_transporte;
    END IF;

    -- Si la parada se elimino (ON DELETE CASCADE borra funciona), no aplica.
    IF NOT EXISTS (SELECT 1 FROM parada_transporte
                    WHERE id_parada_transporte = v_id_parada) THEN
        RETURN NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM funciona
                    WHERE id_parada_transporte = v_id_parada) THEN
        RAISE EXCEPTION '[RR-23] La parada de transporte % debe tener al menos un horario de funcionamiento.', v_id_parada
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_parada_con_horario ON parada_transporte;
CREATE CONSTRAINT TRIGGER trg_parada_con_horario
    AFTER INSERT ON parada_transporte
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_parada_con_horario();

DROP TRIGGER IF EXISTS trg_funciona_parada_no_vacia ON funciona;
CREATE CONSTRAINT TRIGGER trg_funciona_parada_no_vacia
    AFTER UPDATE OF id_parada_transporte OR DELETE ON funciona
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_parada_con_horario();


-- =============================================================================
-- RR-25: Una parada cuya via tiene cierre total no puede estar activa como
--        transbordo.
-- (a) Se rechaza registrar o activar una parada sobre una via con cierre total.
-- (b) Transicion automatica: cuando una via pasa a 'cierre total', sus paradas
--     'activa' pasan a 'en mantenimiento'. Al reabrir la via, el administrador
--     reactiva las paradas que correspondan.
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_validar_parada_via_operativa()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado_via infraestructura_fisica.estado_via%TYPE;
BEGIN
    IF NEW.estado_disponibilidad <> 'activa' THEN
        RETURN NEW;
    END IF;

    SELECT estado_via
      INTO v_estado_via
      FROM infraestructura_fisica
     WHERE id_infraestructura_fisica = NEW.id_infraestructura_fisica;

    IF v_estado_via = 'cierre total' THEN
        RAISE EXCEPTION '[RR-25] La parada % no puede estar activa: su via % tiene cierre total.',
            NEW.codigo_del_terminal, NEW.id_infraestructura_fisica
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_parada_via_operativa ON parada_transporte;
CREATE TRIGGER trg_parada_via_operativa
    BEFORE INSERT OR UPDATE OF estado_disponibilidad, id_infraestructura_fisica
    ON parada_transporte
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_parada_via_operativa();


CREATE OR REPLACE FUNCTION fn_via_cierre_total_paradas()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_total INTEGER;
BEGIN
    UPDATE parada_transporte
       SET estado_disponibilidad = 'en mantenimiento'
     WHERE id_infraestructura_fisica = NEW.id_infraestructura_fisica
       AND estado_disponibilidad = 'activa';

    GET DIAGNOSTICS v_total = ROW_COUNT;

    IF v_total > 0 THEN
        RAISE NOTICE '[RR-25] La via % paso a cierre total: % parada(s) pasaron a en mantenimiento.',
            NEW.codigo_via, v_total;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_via_cierre_total_paradas ON infraestructura_fisica;
CREATE TRIGGER trg_via_cierre_total_paradas
    AFTER UPDATE OF estado_via ON infraestructura_fisica
    FOR EACH ROW
    WHEN (NEW.estado_via = 'cierre total'
          AND OLD.estado_via IS DISTINCT FROM 'cierre total')
    EXECUTE FUNCTION fn_via_cierre_total_paradas();


-- =============================================================================
-- RR-52: Cada Perfil pertenece a exactamente un actor: visitante, guia,
--        comercio, ente publico o administrador.
--   (forall p | Perfil(p) : (exists!1 x | Visitante(x) or Guia(x) or
--    Comercio(x) or Ente_Publico(x) or Administrador(x) : x.idPerfil = p.idPerfil))
-- La unicidad dentro de cada tabla ya la dan los UNIQUE (id_perfil) de RR-53,
-- RR-55, RR-57, RR-59 y RR-68; aqui se controla entre tablas.
-- Diferido: el perfil y su actor se registran en la misma transaccion.
-- SECURITY DEFINER: el trigger debe contar en las cinco tablas aunque quien
-- modifica la fila (p. ej. rv_visitante) no tenga SELECT sobre administrador.
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_perfil_cantidad_actores(p_id_perfil NUMERIC)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT (SELECT COUNT(*) FROM visitante     WHERE id_perfil = p_id_perfil)
         + (SELECT COUNT(*) FROM guia          WHERE id_perfil = p_id_perfil)
         + (SELECT COUNT(*) FROM comercio      WHERE id_perfil = p_id_perfil)
         + (SELECT COUNT(*) FROM ente_publico  WHERE id_perfil = p_id_perfil)
         + (SELECT COUNT(*) FROM administrador WHERE id_perfil = p_id_perfil);
$$;

CREATE OR REPLACE FUNCTION fn_validar_perfil_un_actor()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_perfiles NUMERIC[] := ARRAY[]::NUMERIC[];
    v_id       NUMERIC;
    v_total    INTEGER;
BEGIN
    IF TG_TABLE_NAME = 'perfil' THEN
        v_perfiles := ARRAY[NEW.id_perfil];
    ELSE
        -- Tablas de actores: el perfil nuevo no puede quedar con dos actores y
        -- el perfil anterior no puede quedar sin actor.
        IF TG_OP IN ('INSERT', 'UPDATE') THEN
            v_perfiles := v_perfiles || NEW.id_perfil;
        END IF;
        IF TG_OP = 'DELETE'
           OR (TG_OP = 'UPDATE' AND OLD.id_perfil IS DISTINCT FROM NEW.id_perfil) THEN
            v_perfiles := v_perfiles || OLD.id_perfil;
        END IF;
    END IF;

    FOREACH v_id IN ARRAY v_perfiles
    LOOP
        -- Si el perfil se elimino en la misma transaccion, no aplica.
        CONTINUE WHEN NOT EXISTS (SELECT 1 FROM perfil WHERE id_perfil = v_id);

        v_total := fn_perfil_cantidad_actores(v_id);

        IF v_total = 0 THEN
            RAISE EXCEPTION '[RR-52] El perfil % no pertenece a ningun actor (visitante, guia, comercio, ente publico o administrador).', v_id
                USING ERRCODE = 'P0001';
        ELSIF v_total > 1 THEN
            RAISE EXCEPTION '[RR-52] El perfil % pertenece a mas de un actor; cada perfil corresponde a exactamente uno.', v_id
                USING ERRCODE = 'P0001';
        END IF;
    END LOOP;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_perfil_un_actor ON perfil;
CREATE CONSTRAINT TRIGGER trg_perfil_un_actor
    AFTER INSERT ON perfil
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_perfil_un_actor();

DROP TRIGGER IF EXISTS trg_visitante_perfil_un_actor ON visitante;
CREATE CONSTRAINT TRIGGER trg_visitante_perfil_un_actor
    AFTER INSERT OR UPDATE OF id_perfil OR DELETE ON visitante
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_perfil_un_actor();

DROP TRIGGER IF EXISTS trg_guia_perfil_un_actor ON guia;
CREATE CONSTRAINT TRIGGER trg_guia_perfil_un_actor
    AFTER INSERT OR UPDATE OF id_perfil OR DELETE ON guia
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_perfil_un_actor();

DROP TRIGGER IF EXISTS trg_comercio_perfil_un_actor ON comercio;
CREATE CONSTRAINT TRIGGER trg_comercio_perfil_un_actor
    AFTER INSERT OR UPDATE OF id_perfil OR DELETE ON comercio
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_perfil_un_actor();

DROP TRIGGER IF EXISTS trg_ente_publico_perfil_un_actor ON ente_publico;
CREATE CONSTRAINT TRIGGER trg_ente_publico_perfil_un_actor
    AFTER INSERT OR UPDATE OF id_perfil OR DELETE ON ente_publico
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_perfil_un_actor();

DROP TRIGGER IF EXISTS trg_administrador_perfil_un_actor ON administrador;
CREATE CONSTRAINT TRIGGER trg_administrador_perfil_un_actor
    AFTER INSERT OR UPDATE OF id_perfil OR DELETE ON administrador
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_perfil_un_actor();


-- =============================================================================
-- RR-69: La cedula o pasaporte de un administrador no puede ser la de un
--        visitante.
--   (forall a, v | Administrador(a) and Visitante(v) :
--    a.cedulaPasaporte <> v.cedulaPasaporte)
-- Se compara sin espacios y sin distinguir mayusculas (v-123 = V-123).
-- SECURITY DEFINER: al registrar un visitante se consulta administrador, que
-- solo pueden leer los administradores.
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_validar_cedula_admin_visitante()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_TABLE_NAME = 'administrador' THEN
        IF EXISTS (SELECT 1 FROM visitante
                    WHERE upper(btrim(cedula_pasaporte)) = upper(btrim(NEW.cedula_pasaporte))) THEN
            RAISE EXCEPTION '[RR-69] La cedula o pasaporte % ya corresponde a un visitante; no puede registrarse como administrador.',
                NEW.cedula_pasaporte
                USING ERRCODE = 'P0001';
        END IF;
    ELSE
        IF EXISTS (SELECT 1 FROM administrador
                    WHERE upper(btrim(cedula_pasaporte)) = upper(btrim(NEW.cedula_pasaporte))) THEN
            RAISE EXCEPTION '[RR-69] La cedula o pasaporte % ya corresponde a un administrador; no puede registrarse como visitante.',
                NEW.cedula_pasaporte
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_administrador_cedula_no_visitante ON administrador;
CREATE TRIGGER trg_administrador_cedula_no_visitante
    BEFORE INSERT OR UPDATE OF cedula_pasaporte ON administrador
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_cedula_admin_visitante();

DROP TRIGGER IF EXISTS trg_visitante_cedula_no_administrador ON visitante;
CREATE TRIGGER trg_visitante_cedula_no_administrador
    BEFORE INSERT OR UPDATE OF cedula_pasaporte ON visitante
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_cedula_admin_visitante();


-- =============================================================================
-- [REQ-33] La cedula o pasaporte de un administrador es su identificador y no
--          se modifica.
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_administrador_cedula_inmutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION '[REQ-33] La cedula o pasaporte del administrador % no se puede modificar.', OLD.cedula_pasaporte
        USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS trg_administrador_cedula_inmutable ON administrador;
CREATE TRIGGER trg_administrador_cedula_inmutable
    BEFORE UPDATE OF cedula_pasaporte ON administrador
    FOR EACH ROW
    WHEN (OLD.cedula_pasaporte IS DISTINCT FROM NEW.cedula_pasaporte)
    EXECUTE FUNCTION fn_administrador_cedula_inmutable();


-- =============================================================================
-- [VA-03] Integridad territorial: no se puede eliminar un estado, municipio o
-- parroquia que tenga hitos asociados. Las FK ya lo impiden; este trigger da un
-- mensaje claro antes de que falle la FK.
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_validar_territorio_sin_hitos()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_total INTEGER;
    v_nombre TEXT;
BEGIN
    IF TG_TABLE_NAME = 'parroquia' THEN
        v_nombre := 'La parroquia ' || OLD.nombre_parroquia;
        SELECT COUNT(*) INTO v_total
          FROM hito
         WHERE id_parroquia = OLD.id_parroquia;
    ELSIF TG_TABLE_NAME = 'municipio' THEN
        v_nombre := 'El municipio ' || OLD.nombre_municipio;
        SELECT COUNT(*) INTO v_total
          FROM hito h
          JOIN parroquia p ON p.id_parroquia = h.id_parroquia
         WHERE p.id_municipio = OLD.id_municipio;
    ELSE
        v_nombre := 'El estado ' || OLD.nombre_estado;
        SELECT COUNT(*) INTO v_total
          FROM hito h
          JOIN parroquia p ON p.id_parroquia = h.id_parroquia
          JOIN municipio m ON m.id_municipio = p.id_municipio
         WHERE m.id_estado = OLD.id_estado;
    END IF;

    IF v_total > 0 THEN
        RAISE EXCEPTION '[VA-03] % no se puede eliminar: tiene % hito(s) asociado(s).', v_nombre, v_total
            USING ERRCODE = 'P0001';
    END IF;

    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_parroquia_sin_hitos ON parroquia;
CREATE TRIGGER trg_parroquia_sin_hitos
    BEFORE DELETE ON parroquia
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_territorio_sin_hitos();

DROP TRIGGER IF EXISTS trg_municipio_sin_hitos ON municipio;
CREATE TRIGGER trg_municipio_sin_hitos
    BEFORE DELETE ON municipio
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_territorio_sin_hitos();

DROP TRIGGER IF EXISTS trg_estado_sin_hitos ON estado;
CREATE TRIGGER trg_estado_sin_hitos
    BEFORE DELETE ON estado
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_territorio_sin_hitos();


-- =============================================================================
-- [VA-03] Borrado de la division territorial.
-- Las FK no tienen ON DELETE CASCADE, asi que borrar un municipio exige borrar
-- antes sus parroquias, y borrar un estado exige borrar sus municipios (y RR-01
-- impide dejar un estado sin municipios). Estos procedimientos lo hacen en una
-- sola llamada. Si el municipio esta referenciado por rutas, guias o entes
-- publicos (trabaja, competencia, ruta_turistica), la FK lo impide.
-- =============================================================================
CREATE OR REPLACE PROCEDURE sp_eliminar_municipio(p_id_municipio NUMERIC)
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM municipio WHERE id_municipio = p_id_municipio) THEN
        RAISE EXCEPTION '[VA-03] No existe el municipio %.', p_id_municipio
            USING ERRCODE = 'P0001';
    END IF;

    -- Se revisa antes de borrar las parroquias para dar un mensaje claro.
    IF EXISTS (SELECT 1
                 FROM hito h
                 JOIN parroquia p ON p.id_parroquia = h.id_parroquia
                WHERE p.id_municipio = p_id_municipio) THEN
        RAISE EXCEPTION '[VA-03] El municipio % no se puede eliminar: tiene hitos asociados.', p_id_municipio
            USING ERRCODE = 'P0001';
    END IF;

    DELETE FROM parroquia WHERE id_municipio = p_id_municipio;
    DELETE FROM municipio WHERE id_municipio = p_id_municipio;
END;
$$;

CREATE OR REPLACE PROCEDURE sp_eliminar_estado(p_id_estado NUMERIC)
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM estado WHERE id_estado = p_id_estado) THEN
        RAISE EXCEPTION '[VA-03] No existe el estado %.', p_id_estado
            USING ERRCODE = 'P0001';
    END IF;

    IF EXISTS (SELECT 1
                 FROM hito h
                 JOIN parroquia p ON p.id_parroquia = h.id_parroquia
                 JOIN municipio m ON m.id_municipio = p.id_municipio
                WHERE m.id_estado = p_id_estado) THEN
        RAISE EXCEPTION '[VA-03] El estado % no se puede eliminar: tiene hitos asociados.', p_id_estado
            USING ERRCODE = 'P0001';
    END IF;

    DELETE FROM parroquia
     WHERE id_municipio IN (SELECT id_municipio FROM municipio WHERE id_estado = p_id_estado);
    DELETE FROM municipio WHERE id_estado = p_id_estado;
    DELETE FROM estado    WHERE id_estado = p_id_estado;
END;
$$;


-- =============================================================================
-- [REQ-33] Gestion de cuentas de administradores.
-- La contrasena se guarda tal como la envia la aplicacion (perfil.contrasena).
-- =============================================================================

-- Validacion comun de nombre, apellido y correo.
CREATE OR REPLACE FUNCTION fn_validar_datos_administrador(
    p_nombre   VARCHAR,
    p_apellido VARCHAR,
    p_correo   VARCHAR
)
RETURNS VOID
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
    IF p_nombre IS NOT NULL AND btrim(p_nombre) = '' THEN
        RAISE EXCEPTION '[REQ-33] El nombre del administrador no puede estar vacio.'
            USING ERRCODE = 'P0001';
    END IF;
    IF p_apellido IS NOT NULL AND btrim(p_apellido) = '' THEN
        RAISE EXCEPTION '[REQ-33] El apellido del administrador no puede estar vacio.'
            USING ERRCODE = 'P0001';
    END IF;
    IF p_correo IS NOT NULL AND p_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
        RAISE EXCEPTION '[REQ-33] El correo % no tiene un formato valido.', p_correo
            USING ERRCODE = 'P0001';
    END IF;
END;
$$;

-- Create (C): registra el perfil y el administrador en una sola operacion y
-- devuelve el id_administrador. RR-52 y RR-69 los validan los triggers.
CREATE OR REPLACE FUNCTION fn_registrar_administrador(
    p_cedula_pasaporte VARCHAR,
    p_nombre           VARCHAR,
    p_apellido         VARCHAR,
    p_correo           VARCHAR,
    p_contrasena       VARCHAR
)
RETURNS NUMERIC
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_perfil        perfil.id_perfil%TYPE;
    v_id_administrador administrador.id_administrador%TYPE;
BEGIN
    IF p_cedula_pasaporte IS NULL OR btrim(p_cedula_pasaporte) = '' THEN
        RAISE EXCEPTION '[REQ-33] La cedula o pasaporte es obligatoria.'
            USING ERRCODE = 'P0001';
    END IF;
    IF p_nombre IS NULL OR p_apellido IS NULL OR p_correo IS NULL THEN
        RAISE EXCEPTION '[REQ-33] Nombre, apellido y correo son obligatorios.'
            USING ERRCODE = 'P0001';
    END IF;
    IF p_contrasena IS NULL OR btrim(p_contrasena) = '' THEN
        RAISE EXCEPTION '[REQ-33] La contrasena es obligatoria.'
            USING ERRCODE = 'P0001';
    END IF;

    PERFORM fn_validar_datos_administrador(p_nombre, p_apellido, p_correo);

    IF EXISTS (SELECT 1 FROM administrador
                WHERE upper(btrim(cedula_pasaporte)) = upper(btrim(p_cedula_pasaporte))) THEN
        RAISE EXCEPTION '[REQ-33] Ya existe un administrador con la cedula o pasaporte %.', p_cedula_pasaporte
            USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO perfil (contrasena)
    VALUES (p_contrasena)
    RETURNING id_perfil INTO v_id_perfil;

    INSERT INTO administrador (cedula_pasaporte, nombre, apellido, correo, id_perfil)
    VALUES (btrim(p_cedula_pasaporte), btrim(p_nombre), btrim(p_apellido), btrim(p_correo), v_id_perfil)
    RETURNING id_administrador INTO v_id_administrador;

    RETURN v_id_administrador;
END;
$$;

-- Update (U): modifica nombre, apellido, correo y/o contrasena. Un parametro
-- NULL deja el valor actual. La cedula no se modifica.
CREATE OR REPLACE PROCEDURE sp_actualizar_administrador(
    p_id_administrador NUMERIC,
    p_nombre           VARCHAR DEFAULT NULL,
    p_apellido         VARCHAR DEFAULT NULL,
    p_correo           VARCHAR DEFAULT NULL,
    p_contrasena       VARCHAR DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_perfil perfil.id_perfil%TYPE;
BEGIN
    SELECT id_perfil
      INTO v_id_perfil
      FROM administrador
     WHERE id_administrador = p_id_administrador;

    IF NOT FOUND THEN
        RAISE EXCEPTION '[REQ-33] No existe el administrador %.', p_id_administrador
            USING ERRCODE = 'P0001';
    END IF;

    PERFORM fn_validar_datos_administrador(p_nombre, p_apellido, p_correo);

    UPDATE administrador
       SET nombre   = COALESCE(btrim(p_nombre),   nombre),
           apellido = COALESCE(btrim(p_apellido), apellido),
           correo   = COALESCE(btrim(p_correo),   correo)
     WHERE id_administrador = p_id_administrador;

    IF p_contrasena IS NOT NULL THEN
        IF btrim(p_contrasena) = '' THEN
            RAISE EXCEPTION '[REQ-33] La contrasena no puede estar vacia.'
                USING ERRCODE = 'P0001';
        END IF;
        UPDATE perfil
           SET contrasena = p_contrasena
         WHERE id_perfil = v_id_perfil;
    END IF;
END;
$$;

-- Delete (D): borrado fisico de la cuenta de un administrador, ejecutado por
-- otro administrador. Como el ejecutor debe ser otro administrador existente,
-- nunca se puede eliminar al ultimo administrador de la plataforma.
BEGIN;
CREATE OR REPLACE PROCEDURE sp_eliminar_administrador(
    p_id_administrador          NUMERIC,
    p_id_administrador_ejecutor NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    v_id_perfil public.perfil.id_perfil%TYPE;
BEGIN
    -- Serializa bajas simultaneas antes de comprobar ambas cuentas.
    LOCK TABLE public.administrador IN SHARE ROW EXCLUSIVE MODE;
    IF p_id_administrador = p_id_administrador_ejecutor THEN
        RAISE EXCEPTION '[REQ-33] Un administrador no puede eliminar su propia cuenta; debe hacerlo otro administrador.'
            USING ERRCODE = 'P0001';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.administrador
                    WHERE id_administrador = p_id_administrador_ejecutor) THEN
        RAISE EXCEPTION '[REQ-33] El ejecutor % no es un administrador.', p_id_administrador_ejecutor
            USING ERRCODE = 'P0001';
    END IF;

    SELECT id_perfil
      INTO v_id_perfil
      FROM public.administrador
     WHERE id_administrador = p_id_administrador;

    IF NOT FOUND THEN
        RAISE EXCEPTION '[REQ-33] No existe el administrador %.', p_id_administrador
            USING ERRCODE = 'P0001';
    END IF;

    -- RR-52: el perfil se borra junto con su actor.
    DELETE FROM public.administrador WHERE id_administrador = p_id_administrador;
    DELETE FROM public.perfil        WHERE id_perfil = v_id_perfil;
END;
$$;

REVOKE ALL ON PROCEDURE public.sp_eliminar_administrador(numeric, numeric) FROM PUBLIC;
DO $$
DECLARE
    v_rol text;
BEGIN
    FOREACH v_rol IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_rol) THEN
            EXECUTE format('REVOKE ALL ON PROCEDURE public.sp_eliminar_administrador(numeric,numeric) FROM %I', v_rol);
        END IF;
    END LOOP;
END;
$$;
COMMIT;
