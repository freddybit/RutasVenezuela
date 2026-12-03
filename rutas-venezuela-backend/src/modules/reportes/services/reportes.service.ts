import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type {
  ConsultarReporteAfluenciaHitosDto,
  ConsultarReporteCoberturaRutasDto,
  ConsultarReporteExpedienteDto,
} from '../dto/reporte.dto.js';
import type {
  CoberturaRutaItem,
  HitoAfluencia3DItem,
  HitoCoubicadoResumen,
  PasoSecuenciaCobertura,
  ReporteAfluenciaHitosRespuesta,
  ReporteCoberturaRutasRespuesta,
  ReporteExpedienteRespuesta,
} from '../models/reporte.model.js';

/**
 * Servicio de reportes agregados de Pasaporte, Cobertura de Rutas y Afluencia 3D
 * (`[REP-01]`, `[REP-02]`, `[REP-03]`, `D-23`, `D-29`).
 */
@Injectable()
export class ReportesService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  // =========================================================================
  // [REP-01] EXPEDIENTE DEL VISITANTE, ACCESIBILIDAD Y PASAPORTE
  // =========================================================================

  async generarReporteExpediente(
    consulta: ConsultarReporteExpedienteDto,
    usuario: UsuarioSesion,
  ): Promise<ReporteExpedienteRespuesta> {
    let idVisitanteObjetivo: number;

    if (usuario.rol === Rol.VISITANTE) {
      idVisitanteObjetivo = usuario.id;
    } else if (consulta.idVisitante !== undefined) {
      idVisitanteObjetivo = consulta.idVisitante;
    } else {
      const primero = await this.dataSource.query<{ id_visitante: string | number }[]>(
        `SELECT id_visitante FROM visitante ORDER BY id_visitante ASC LIMIT 1`,
      );
      if (primero.length === 0) {
        throw new NotFoundException('No hay visitantes registrados en la plataforma.');
      }
      idVisitanteObjetivo = Number(primero[0].id_visitante);
    }

    const baseFilas = await this.dataSource.query<
      {
        id_visitante: string | number;
        cedula_pasaporte: string;
        nombres: string;
        apellidos: string;
        pais_origen: string;
        idioma_nativo: string;
        telefono_emergencia: string;
        grupo_sanguineo: string;
        especificaciones_accesibilidad: string | null;
        estado_cuenta: string;
        id_pasaporte_turistico: string | number | null;
        codigo_pasaporte: string | null;
        fecha_apertura: Date | string | null;
        estado_pasaporte: string | null;
        nombre_rango: string | null;
      }[]
    >(
      `
        SELECT v.id_visitante,
               v.cedula_pasaporte,
               v.nombres,
               v.apellidos,
               v.pais_origen,
               v.idioma_nativo,
               v.telefono_emergencia,
               v.grupo_sanguineo,
               v.especificaciones_accesibilidad,
               v.estado_cuenta,
               pt.id_pasaporte_turistico,
               pt.codigo_pasaporte,
               pt.fecha_apertura,
               pt.estado_pasaporte,
               re.nombre_rango
        FROM visitante v
        LEFT JOIN pasaporte_turistico pt ON pt.id_visitante = v.id_visitante
        LEFT JOIN rango_explorador re ON re.id_rango_explorador = pt.id_rango_explorador
        WHERE v.id_visitante = $1
        LIMIT 1
      `,
      [idVisitanteObjetivo],
    );

    if (baseFilas.length === 0 || !baseFilas[0].id_pasaporte_turistico) {
      throw new NotFoundException('No se encontró el expediente ni el pasaporte del visitante.');
    }

    const base = baseFilas[0];
    const idPasaporte = Number(base.id_pasaporte_turistico);
    const soloValidos = consulta.soloValidos !== 'false';

    const paramsSellos: unknown[] = [idVisitanteObjetivo];
    const condicionesSellos: string[] = ['p.id_visitante = $1'];

    if (soloValidos) {
      condicionesSellos.push('p.validado = TRUE');
    }
    if (consulta.desde) {
      paramsSellos.push(consulta.desde);
      condicionesSellos.push(`CAST(p.fecha_paso AS DATE) >= CAST($${paramsSellos.length} AS DATE)`);
    }
    if (consulta.hasta) {
      paramsSellos.push(consulta.hasta);
      condicionesSellos.push(`CAST(p.fecha_paso AS DATE) <= CAST($${paramsSellos.length} AS DATE)`);
    }

    const [kpisFilas, medallasFilas, sellosFilas] = await Promise.all([
      this.dataSource.query<
        {
          sellos_validos: string | number;
          rutas_completadas: string | number;
          estados_visitados: string | number;
        }[]
      >(
        `
          SELECT
            (SELECT COUNT(*) FROM paso WHERE id_visitante = $1 AND validado = TRUE) AS sellos_validos,
            (SELECT COUNT(*) FROM recorrido WHERE id_visitante = $1 AND completado = TRUE) AS rutas_completadas,
            (
              SELECT COUNT(DISTINCT m.id_estado)
              FROM paso p
              INNER JOIN hito h ON h.id_hito = p.id_hito
              INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
              INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
              WHERE p.id_visitante = $1 AND p.validado = TRUE
            ) AS estados_visitados
        `,
        [idVisitanteObjetivo],
      ),
      this.dataSource.query<
        {
          id_insignia_turistica: string | number;
          titulo_insignia: string;
          tipo_regla: 'categoría' | 'ruta';
          categoria_requerida: string | null;
          nombre_recorrido: string | null;
          fecha_obtencion: Date | string;
        }[]
      >(
        `
          SELECT i.id_insignia_turistica,
                 i.titulo_insignia,
                 i.tipo_regla,
                 i.categoria_requerida,
                 rt.nombre_recorrido,
                 l.fecha_obtencion
          FROM logro l
          INNER JOIN insignia_turistica i ON i.id_insignia_turistica = l.id_insignia_turistica
          LEFT JOIN ruta_turistica rt ON rt.id_ruta_turistica = i.id_ruta_turistica
          WHERE l.id_pasaporte_turistico = $1
          ORDER BY l.fecha_obtencion DESC, i.titulo_insignia ASC
        `,
        [idPasaporte],
      ),
      this.dataSource.query<
        {
          id_paso: string | number;
          fecha_paso: Date | string;
          hora_paso: string;
          id_hito: string | number;
          nombre_hito: string;
          nombre_parroquia: string;
          nombre_municipio: string;
          nombre_estado: string;
          categorias: string[] | null;
          latitud: string | number;
          longitud: string | number;
          elevacion_sobre_nivel_mar: string | number;
          altura_dentro_estructura: string | number;
          validado: boolean;
        }[]
      >(
        `
          SELECT p.id_paso,
                 p.fecha_paso,
                 TO_CHAR(p.hora_paso, 'HH24:MI:SS') AS hora_paso,
                 h.id_hito,
                 h.nombre_hito,
                 pa.nombre_parroquia,
                 m.nombre_municipio,
                 e.nombre_estado,
                 COALESCE(
                   ARRAY_AGG(DISTINCT hc.categoria) FILTER (WHERE hc.categoria IS NOT NULL),
                   ARRAY[]::VARCHAR[]
                 ) AS categorias,
                 ug.latitud,
                 ug.longitud,
                 ug.elevacion_sobre_nivel_mar,
                 ug.altura_dentro_estructura,
                 p.validado
          FROM paso p
          INNER JOIN hito h ON h.id_hito = p.id_hito
          INNER JOIN ubicacion_geografica ug ON ug.id_ubicacion_geografica = h.id_ubicacion_geografica
          INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
          INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          LEFT JOIN hito_categoria hc ON hc.id_hito = h.id_hito
          WHERE ${condicionesSellos.join(' AND ')}
          GROUP BY p.id_paso, p.fecha_paso, p.hora_paso, h.id_hito, h.nombre_hito,
                   pa.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
                   ug.latitud, ug.longitud, ug.elevacion_sobre_nivel_mar, ug.altura_dentro_estructura,
                   p.validado
          ORDER BY p.fecha_paso DESC, p.hora_paso DESC, p.id_paso DESC
        `,
        paramsSellos,
      ),
    ]);

    const kpi = kpisFilas[0];

    return {
      generadoEn: new Date().toISOString(),
      filtros: {
        idVisitante: idVisitanteObjetivo,
        desde: consulta.desde ?? null,
        hasta: consulta.hasta ?? null,
        soloValidos,
      },
      expediente: {
        id: Number(base.id_visitante),
        cedulaPasaporte: base.cedula_pasaporte,
        nombres: base.nombres,
        apellidos: base.apellidos,
        paisOrigen: base.pais_origen,
        idiomaNativo: base.idioma_nativo,
        telefonoEmergencia: base.telefono_emergencia,
        grupoSanguineo: base.grupo_sanguineo,
        especificacionesAccesibilidad: base.especificaciones_accesibilidad ?? null,
        estadoCuenta: base.estado_cuenta,
      },
      pasaporte: {
        codigoPasaporte: base.codigo_pasaporte ?? '',
        fechaApertura: base.fecha_apertura ? new Date(base.fecha_apertura).toISOString() : '',
        estadoPasaporte: base.estado_pasaporte ?? base.estado_cuenta,
        rangoActual: base.nombre_rango ?? 'Novato',
        totalSellosValidos: Number(kpi?.sellos_validos ?? 0),
        totalMedallasObtenidas: medallasFilas.length,
        totalRutasCompletadas: Number(kpi?.rutas_completadas ?? 0),
        totalEstadosVisitados: Number(kpi?.estados_visitados ?? 0),
      },
      medallasObtenidas: medallasFilas.map((m) => ({
        id: Number(m.id_insignia_turistica),
        titulo: m.titulo_insignia,
        tipoRegla: m.tipo_regla,
        categoriaRequerida: m.categoria_requerida ?? null,
        nombreRecorrido: m.nombre_recorrido ?? null,
        fechaObtencion: new Date(m.fecha_obtencion).toISOString(),
      })),
      sellos3D: sellosFilas.map((s) => ({
        idPaso: Number(s.id_paso),
        fechaPaso: new Date(s.fecha_paso).toISOString(),
        horaPaso: String(s.hora_paso),
        idHito: Number(s.id_hito),
        hito: s.nombre_hito,
        parroquia: s.nombre_parroquia,
        municipio: s.nombre_municipio,
        estado: s.nombre_estado,
        categorias: Array.isArray(s.categorias) ? s.categorias : [],
        latitud: Number(s.latitud),
        longitud: Number(s.longitud),
        elevacionSobreNivelMar: Number(s.elevacion_sobre_nivel_mar),
        alturaDentroEstructura: Number(s.altura_dentro_estructura),
        validado: Boolean(s.validado),
      })),
    };
  }

  // =========================================================================
  // [REP-02] AUDITORÍA DE RUTAS, COBERTURA Y PROGRESO DE CIRCUITOS
  // =========================================================================

  async generarReporteCoberturaRutas(
    consulta: ConsultarReporteCoberturaRutasDto,
    usuario: UsuarioSesion,
  ): Promise<ReporteCoberturaRutasRespuesta> {
    const idVisitanteObjetivo =
      usuario.rol === Rol.VISITANTE ? usuario.id : (consulta.idVisitante ?? null);

    let visitanteEvaluado: ReporteCoberturaRutasRespuesta['visitanteEvaluado'] = null;
    if (idVisitanteObjetivo !== null) {
      const visFilas = await this.dataSource.query<
        { id_visitante: string | number; nombre_completo: string; cedula_pasaporte: string }[]
      >(
        `
          SELECT id_visitante, (nombres || ' ' || apellidos) AS nombre_completo, cedula_pasaporte
          FROM visitante
          WHERE id_visitante = $1
          LIMIT 1
        `,
        [idVisitanteObjetivo],
      );
      if (visFilas.length > 0) {
        visitanteEvaluado = {
          id: Number(visFilas[0].id_visitante),
          nombreCompleto: visFilas[0].nombre_completo,
          cedulaPasaporte: visFilas[0].cedula_pasaporte,
        };
      }
    }

    const condiciones: string[] = [`rt.estado_ruta = 'activa'`];
    const params: unknown[] = [];

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`m.id_estado = $${params.length}`);
    }
    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`rt.id_municipio = $${params.length}`);
    }
    if (consulta.dificultad) {
      params.push(consulta.dificultad);
      condiciones.push(`rt.nivel_dificultad = $${params.length}`);
    }
    if (consulta.tipo === 'fija') {
      condiciones.push(`rt.id_visitante_creador IS NULL`);
    } else if (consulta.tipo === 'dinamica') {
      condiciones.push(`rt.id_visitante_creador IS NOT NULL`);
    }
    if (consulta.categoria) {
      params.push(consulta.categoria);
      condiciones.push(`
        EXISTS (
          SELECT 1
          FROM conforma c_cat
          INNER JOIN hito_categoria hc_cat ON hc_cat.id_hito = c_cat.id_hito
          WHERE c_cat.id_ruta_turistica = rt.id_ruta_turistica
            AND hc_cat.categoria = $${params.length}
        )
      `);
    }

    const rutasFilas = await this.dataSource.query<
      {
        id_ruta_turistica: string | number;
        nombre_recorrido: string;
        nombre_municipio: string;
        nombre_estado: string;
        id_visitante_creador: string | number | null;
        nivel_dificultad: string;
        duracion: string | number;
        recorridos_realizados: string | number;
      }[]
    >(
      `
        SELECT rt.id_ruta_turistica,
               rt.nombre_recorrido,
               m.nombre_municipio,
               e.nombre_estado,
               rt.id_visitante_creador,
               rt.nivel_dificultad,
               rt.duracion,
               rt.recorridos_realizados
        FROM ruta_turistica rt
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        WHERE ${condiciones.join(' AND ')}
        ORDER BY e.nombre_estado ASC, m.nombre_municipio ASC, rt.nombre_recorrido ASC
      `,
      params,
    );

    const rutaIds = rutasFilas.map((r) => Number(r.id_ruta_turistica));
    const categoriasPorRuta = new Map<number, string[]>();
    const secuenciaPorRuta = new Map<number, { orden: number; tipo: 'hito' | 'parada'; idHito: number | null; nombre: string }[]>();
    const selladosVisitante = new Set<number>();
    const recorridosPorRuta = new Map<number, { completado: boolean; fechaCompletado: string | null }>();

    if (rutaIds.length > 0) {
      const [catFilas, secFilas] = await Promise.all([
        this.dataSource.query<{ id_ruta_turistica: string | number; categoria: string }[]>(
          `
            SELECT DISTINCT c.id_ruta_turistica, hc.categoria
            FROM conforma c
            INNER JOIN hito_categoria hc ON hc.id_hito = c.id_hito
            WHERE c.id_ruta_turistica = ANY($1::numeric[])
            ORDER BY c.id_ruta_turistica ASC, hc.categoria ASC
          `,
          [rutaIds],
        ),
        this.dataSource.query<
          {
            id_ruta_turistica: string | number;
            orden: string | number;
            tipo: 'hito' | 'parada';
            id_hito: string | number | null;
            nombre: string;
          }[]
        >(
          `
            SELECT c.id_ruta_turistica,
                   c.orden,
                   'hito'::text AS tipo,
                   c.id_hito,
                   h.nombre_hito AS nombre
            FROM conforma c
            INNER JOIN hito h ON h.id_hito = c.id_hito
            WHERE c.id_ruta_turistica = ANY($1::numeric[])
            UNION ALL
            SELECT u.id_ruta_turistica,
                   u.orden_parada AS orden,
                   'parada'::text AS tipo,
                   NULL::numeric AS id_hito,
                   pt.nombre_parada AS nombre
            FROM usa u
            INNER JOIN parada_transporte pt ON pt.id_parada_transporte = u.id_parada_transporte
            WHERE u.id_ruta_turistica = ANY($1::numeric[])
            ORDER BY id_ruta_turistica ASC, orden ASC
          `,
          [rutaIds],
        ),
      ]);

      for (const cf of catFilas) {
        const idR = Number(cf.id_ruta_turistica);
        const list = categoriasPorRuta.get(idR) ?? [];
        list.push(cf.categoria);
        categoriasPorRuta.set(idR, list);
      }

      for (const sf of secFilas) {
        const idR = Number(sf.id_ruta_turistica);
        const list = secuenciaPorRuta.get(idR) ?? [];
        list.push({
          orden: Number(sf.orden),
          tipo: sf.tipo,
          idHito: sf.id_hito !== null ? Number(sf.id_hito) : null,
          nombre: sf.nombre,
        });
        secuenciaPorRuta.set(idR, list);
      }

      if (idVisitanteObjetivo !== null) {
        const [pasoFilas, recFilas] = await Promise.all([
          this.dataSource.query<{ id_hito: string | number }[]>(
            `SELECT id_hito FROM paso WHERE id_visitante = $1 AND validado = TRUE`,
            [idVisitanteObjetivo],
          ),
          this.dataSource.query<
            {
              id_ruta_turistica: string | number;
              completado: boolean;
              fecha_completado: Date | string | null;
            }[]
          >(
            `
              SELECT id_ruta_turistica, completado, fecha_completado
              FROM recorrido
              WHERE id_visitante = $1 AND id_ruta_turistica = ANY($2::numeric[])
            `,
            [idVisitanteObjetivo, rutaIds],
          ),
        ]);

        for (const pf of pasoFilas) {
          selladosVisitante.add(Number(pf.id_hito));
        }
        for (const rf of recFilas) {
          recorridosPorRuta.set(Number(rf.id_ruta_turistica), {
            completado: Boolean(rf.completado),
            fechaCompletado: rf.fecha_completado
              ? new Date(rf.fecha_completado).toISOString()
              : null,
          });
        }
      }
    }

    const rutas: CoberturaRutaItem[] = rutasFilas.map((r) => {
      const idRuta = Number(r.id_ruta_turistica);
      const secCruda = secuenciaPorRuta.get(idRuta) ?? [];
      const secuencia: PasoSecuenciaCobertura[] = secCruda.map((s) => ({
        orden: s.orden,
        tipo: s.tipo,
        nombre: s.nombre,
        sellado: s.tipo === 'hito' && s.idHito !== null ? selladosVisitante.has(s.idHito) : false,
      }));

      const hitosSec = secuencia.filter((s) => s.tipo === 'hito');
      const totalHitos = hitosSec.length;
      const hitosVisitados = hitosSec.filter((s) => s.sellado).length;
      const porcentajeAvance =
        totalHitos > 0 ? Math.round((hitosVisitados / totalHitos) * 100) : 0;
      const rec = recorridosPorRuta.get(idRuta);

      return {
        idRuta,
        nombreRecorrido: r.nombre_recorrido,
        municipio: r.nombre_municipio,
        estado: r.nombre_estado,
        esFija: r.id_visitante_creador === null,
        nivelDificultad: r.nivel_dificultad,
        duracion: Number(r.duracion),
        recorridosRealizados: Number(r.recorridos_realizados),
        categorias: categoriasPorRuta.get(idRuta) ?? [],
        secuencia,
        totalHitos,
        hitosVisitados,
        porcentajeAvance,
        completado: rec?.completado ?? false,
        fechaCompletado: rec?.fechaCompletado ?? null,
      };
    });

    const rutasCompletadas = rutas.filter((r) => r.completado).length;
    const promedioCobertura =
      rutas.length > 0
        ? Math.round(rutas.reduce((acc, r) => acc + r.porcentajeAvance, 0) / rutas.length)
        : 0;
    const totalRecorridosRealizados = rutas.reduce((acc, r) => acc + r.recorridosRealizados, 0);

    return {
      generadoEn: new Date().toISOString(),
      filtros: {
        idEstado: consulta.idEstado ?? null,
        idMunicipio: consulta.idMunicipio ?? null,
        categoria: consulta.categoria ?? null,
        dificultad: consulta.dificultad ?? null,
        tipo: consulta.tipo ?? null,
        idVisitante: idVisitanteObjetivo,
      },
      visitanteEvaluado,
      totales: {
        totalRutas: rutas.length,
        rutasCompletadas,
        promedioCobertura,
        totalRecorridosRealizados,
      },
      rutas,
    };
  }

  // =========================================================================
  // [REP-03] CATÁLOGO GEOGRÁFICO 3D Y AFLUENCIA DE HITOS PATRIMONIALES
  // =========================================================================

  async generarReporteAfluenciaHitos(
    consulta: ConsultarReporteAfluenciaHitosDto,
    usuario: UsuarioSesion,
  ): Promise<ReporteAfluenciaHitosRespuesta> {
    const competenciaEfectiva: 'mia' | 'todas' =
      usuario.rol === Rol.ENTE_PUBLICO && consulta.competencia !== 'todas' ? 'mia' : 'todas';

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (competenciaEfectiva === 'mia') {
      params.push(usuario.id);
      condiciones.push(`
        EXISTS (
          SELECT 1
          FROM competencia comp
          WHERE comp.id_ente_publico = $${params.length}
            AND comp.id_municipio = m.id_municipio
        )
      `);
    }

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`m.id_estado = $${params.length}`);
    }
    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`pa.id_municipio = $${params.length}`);
    }
    if (consulta.estadoOperativo) {
      params.push(consulta.estadoOperativo);
      condiciones.push(`h.estado_operativo = $${params.length}`);
    }
    if (consulta.categoria) {
      params.push(consulta.categoria);
      condiciones.push(`
        EXISTS (
          SELECT 1
          FROM hito_categoria hc_f
          WHERE hc_f.id_hito = h.id_hito AND hc_f.categoria = $${params.length}
        )
      `);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const [hitosFilas, coubicadosFilas] = await Promise.all([
      this.dataSource.query<
        {
          id_hito: string | number;
          nombre_hito: string;
          nombre_parroquia: string;
          nombre_municipio: string;
          nombre_estado: string;
          categorias: string[] | null;
          estado_operativo: string;
          libre_acceso: boolean;
          latitud: string | number;
          longitud: string | number;
          elevacion_sobre_nivel_mar: string | number;
          altura_dentro_estructura: string | number;
          total_sellos_presenciales: string | number;
        }[]
      >(
        `
          SELECT h.id_hito,
                 h.nombre_hito,
                 pa.nombre_parroquia,
                 m.nombre_municipio,
                 e.nombre_estado,
                 COALESCE(
                   ARRAY_AGG(DISTINCT hc.categoria) FILTER (WHERE hc.categoria IS NOT NULL),
                   ARRAY[]::VARCHAR[]
                 ) AS categorias,
                 h.estado_operativo,
                 h.libre_acceso,
                 ug.latitud,
                 ug.longitud,
                 ug.elevacion_sobre_nivel_mar,
                 ug.altura_dentro_estructura,
                 COUNT(DISTINCT p.id_paso) AS total_sellos_presenciales
          FROM hito h
          INNER JOIN ubicacion_geografica ug ON ug.id_ubicacion_geografica = h.id_ubicacion_geografica
          INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
          INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          LEFT JOIN hito_categoria hc ON hc.id_hito = h.id_hito
          LEFT JOIN paso p ON p.id_hito = h.id_hito AND p.validado = TRUE
          ${whereSql}
          GROUP BY h.id_hito, h.nombre_hito, pa.nombre_parroquia, m.nombre_municipio,
                   e.nombre_estado, h.estado_operativo, h.libre_acceso,
                   ug.latitud, ug.longitud, ug.elevacion_sobre_nivel_mar, ug.altura_dentro_estructura
          ORDER BY total_sellos_presenciales DESC, h.nombre_hito ASC
        `,
        params,
      ),
      this.dataSource.query<
        {
          id_hito: string | number;
          nombre_hito: string;
          latitud: string | number;
          longitud: string | number;
          altura_dentro_estructura: string | number;
        }[]
      >(
        `
          SELECT h.id_hito,
                 h.nombre_hito,
                 ug.latitud,
                 ug.longitud,
                 ug.altura_dentro_estructura
          FROM hito h
          INNER JOIN ubicacion_geografica ug ON ug.id_ubicacion_geografica = h.id_ubicacion_geografica
          ORDER BY ug.altura_dentro_estructura ASC, h.nombre_hito ASC
        `,
      ),
    ]);

    const mapaCoordenada = new Map<string, HitoCoubicadoResumen[]>();
    for (const c of coubicadosFilas) {
      const clave = `${Number(c.latitud).toFixed(6)}|${Number(c.longitud).toFixed(6)}`;
      const lista = mapaCoordenada.get(clave) ?? [];
      lista.push({
        idHito: Number(c.id_hito),
        nombreHito: c.nombre_hito,
        alturaDentroEstructura: Number(c.altura_dentro_estructura),
      });
      mapaCoordenada.set(clave, lista);
    }

    const soloMismaCoordenada = consulta.soloMismaCoordenada === 'true';

    let hitos: HitoAfluencia3DItem[] = hitosFilas.map((h) => {
      const idHito = Number(h.id_hito);
      const lat = Number(h.latitud);
      const lon = Number(h.longitud);
      const clave = `${lat.toFixed(6)}|${lon.toFixed(6)}`;
      const pares = (mapaCoordenada.get(clave) ?? []).filter((p) => p.idHito !== idHito);

      return {
        idHito,
        nombreHito: h.nombre_hito,
        parroquia: h.nombre_parroquia,
        municipio: h.nombre_municipio,
        estado: h.nombre_estado,
        categorias: Array.isArray(h.categorias) ? h.categorias : [],
        estadoOperativo: h.estado_operativo,
        libreAcceso: Boolean(h.libre_acceso),
        latitud: lat,
        longitud: lon,
        elevacionSobreNivelMar: Number(h.elevacion_sobre_nivel_mar),
        alturaDentroEstructura: Number(h.altura_dentro_estructura),
        hitosMismaCoordenadaHorizontal: pares,
        totalSellosPresenciales: Number(h.total_sellos_presenciales ?? 0),
      };
    });

    if (soloMismaCoordenada) {
      hitos = hitos.filter((h) => h.hitosMismaCoordenadaHorizontal.length > 0);
    }

    const totales = {
      totalHitos: hitos.length,
      disponibles: hitos.filter((h) => h.estadoOperativo === 'disponible').length,
      enRestauracion: hitos.filter((h) => h.estadoOperativo === 'en restauración').length,
      clausurados: hitos.filter((h) => h.estadoOperativo === 'clausurado temporalmente').length,
      cerrados: hitos.filter((h) => h.estadoOperativo === 'cerrado permanentemente').length,
      hitosConCoubicacion: hitos.filter((h) => h.hitosMismaCoordenadaHorizontal.length > 0).length,
      totalSellosPresenciales: hitos.reduce((acc, h) => acc + h.totalSellosPresenciales, 0),
    };

    return {
      generadoEn: new Date().toISOString(),
      filtros: {
        idEstado: consulta.idEstado ?? null,
        idMunicipio: consulta.idMunicipio ?? null,
        categoria: consulta.categoria ?? null,
        estadoOperativo: consulta.estadoOperativo ?? null,
        soloMismaCoordenada,
        competencia: competenciaEfectiva,
      },
      totales,
      hitos,
    };
  }
}
