import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type {
  ConsultarReporteCoberturaRaDto,
  ConsultarReporteCoberturaTerritorialDto,
  ConsultarReporteHistorialVisitanteDto,
} from '../dto/reporte-cobertura.dto.js';
import type {
  CredencialHistorialItem,
  EstadoCoberturaResumen,
  HitoCoberturaRaItem,
  IncidenciaHistorialItem,
  MesHistorialVisitante,
  MunicipioCoberturaRaResumen,
  MunicipioCoberturaResumen,
  ParroquiaCoberturaItem,
  PuntoAnclajeRaResumen,
  RegistroHistorialMensualItem,
  ReporteCoberturaRaRespuesta,
  ReporteCoberturaTerritorialRespuesta,
  ReporteHistorialVisitanteRespuesta,
  ResenaHistorialItem,
} from '../models/reporte-cobertura.model.js';

const MESES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

/**
 * Servicio de reportes agregados de Cobertura Territorial, Cobertura RA e Historial del Visitante
 * (`[REP-04]`, `[REP-05]`, `[REP-06]`, `D-23`, `D-30`, `D-35`).
 */
@Injectable()
export class ReportesCoberturaService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  // =========================================================================
  // [REP-04] COBERTURA TERRITORIAL DEL CATÁLOGO PATRIMONIAL
  // =========================================================================

  async generarReporteCoberturaTerritorial(
    consulta: ConsultarReporteCoberturaTerritorialDto,
    usuario: UsuarioSesion,
  ): Promise<ReporteCoberturaTerritorialRespuesta> {
    const competenciaEfectiva: 'mia' | 'todas' =
      usuario.rol === Rol.ENTE_PUBLICO && consulta.competencia !== 'todas' ? 'mia' : 'todas';
    const soloSinHitos = consulta.soloSinHitos === 'true';

    const params: unknown[] = [];
    let joinHitoCondicion = 'h.id_parroquia = pa.id_parroquia';
    if (consulta.estadoOperativo) {
      params.push(consulta.estadoOperativo);
      joinHitoCondicion += ` AND h.estado_operativo = $${params.length}`;
    }

    const condiciones: string[] = [];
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
      condiciones.push(`e.id_estado = $${params.length}`);
    }
    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`m.id_municipio = $${params.length}`);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filas = await this.dataSource.query<
      {
        id_estado: string | number;
        nombre_estado: string;
        id_municipio: string | number;
        nombre_municipio: string;
        id_parroquia: string | number | null;
        nombre_parroquia: string | null;
        total_hitos: string | number;
        disponibles: string | number;
        en_restauracion: string | number;
        clausurados: string | number;
        cerrados: string | number;
      }[]
    >(
      `
        SELECT e.id_estado,
               e.nombre_estado,
               m.id_municipio,
               m.nombre_municipio,
               pa.id_parroquia,
               pa.nombre_parroquia,
               COUNT(h.id_hito) AS total_hitos,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'disponible') AS disponibles,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'en restauración') AS en_restauracion,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'clausurado temporalmente') AS clausurados,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'cerrado permanentemente') AS cerrados
        FROM estado e
        INNER JOIN municipio m ON m.id_estado = e.id_estado
        LEFT JOIN parroquia pa ON pa.id_municipio = m.id_municipio
        LEFT JOIN hito h ON ${joinHitoCondicion}
        ${whereSql}
        GROUP BY e.id_estado, e.nombre_estado, m.id_municipio, m.nombre_municipio, pa.id_parroquia, pa.nombre_parroquia
        ORDER BY e.nombre_estado ASC,
                 m.nombre_municipio ASC,
                 CASE WHEN COUNT(h.id_hito) = 0 THEN 0 ELSE 1 END ASC,
                 COUNT(h.id_hito) ASC,
                 pa.nombre_parroquia ASC
      `,
      params,
    );

    const parroquiasCompletas: ParroquiaCoberturaItem[] = [];
    const mapaMunicipios = new Map<number, MunicipioCoberturaResumen>();
    const mapaEstados = new Map<
      number,
      EstadoCoberturaResumen & { municipiosIds: Set<number> }
    >();

    for (const fila of filas) {
      const idEstado = Number(fila.id_estado);
      const idMunicipio = Number(fila.id_municipio);
      const totalHitos = Number(fila.total_hitos ?? 0);
      const disponibles = Number(fila.disponibles ?? 0);
      const enRestauracion = Number(fila.en_restauracion ?? 0);
      const clausurados = Number(fila.clausurados ?? 0);
      const cerrados = Number(fila.cerrados ?? 0);

      let estResumen = mapaEstados.get(idEstado);
      if (!estResumen) {
        estResumen = {
          idEstado,
          estado: fila.nombre_estado,
          totalMunicipios: 0,
          totalParroquias: 0,
          parroquiasSinHitos: 0,
          totalHitos: 0,
          disponibles: 0,
          enRestauracion: 0,
          clausurados: 0,
          cerrados: 0,
          porcentajeCobertura: 0,
          municipiosIds: new Set<number>(),
        };
        mapaEstados.set(idEstado, estResumen);
      }
      estResumen.municipiosIds.add(idMunicipio);

      let munResumen = mapaMunicipios.get(idMunicipio);
      if (!munResumen) {
        munResumen = {
          idEstado,
          estado: fila.nombre_estado,
          idMunicipio,
          municipio: fila.nombre_municipio,
          totalParroquias: 0,
          parroquiasSinHitos: 0,
          totalHitos: 0,
          disponibles: 0,
          enRestauracion: 0,
          clausurados: 0,
          cerrados: 0,
          porcentajeCobertura: 0,
        };
        mapaMunicipios.set(idMunicipio, munResumen);
      }

      if (fila.id_parroquia !== null && fila.nombre_parroquia !== null) {
        const sinHitos = totalHitos === 0;
        parroquiasCompletas.push({
          idEstado,
          estado: fila.nombre_estado,
          idMunicipio,
          municipio: fila.nombre_municipio,
          idParroquia: Number(fila.id_parroquia),
          parroquia: fila.nombre_parroquia,
          sinHitos,
          totalHitos,
          disponibles,
          enRestauracion,
          clausurados,
          cerrados,
        });

        munResumen.totalParroquias += 1;
        munResumen.parroquiasSinHitos += sinHitos ? 1 : 0;
        munResumen.totalHitos += totalHitos;
        munResumen.disponibles += disponibles;
        munResumen.enRestauracion += enRestauracion;
        munResumen.clausurados += clausurados;
        munResumen.cerrados += cerrados;

        estResumen.totalParroquias += 1;
        estResumen.parroquiasSinHitos += sinHitos ? 1 : 0;
        estResumen.totalHitos += totalHitos;
        estResumen.disponibles += disponibles;
        estResumen.enRestauracion += enRestauracion;
        estResumen.clausurados += clausurados;
        estResumen.cerrados += cerrados;
      }
    }

    const resumenMunicipios = Array.from(mapaMunicipios.values()).map((m) => ({
      ...m,
      porcentajeCobertura:
        m.totalParroquias > 0
          ? Math.round(((m.totalParroquias - m.parroquiasSinHitos) / m.totalParroquias) * 100)
          : 0,
    }));

    const resumenEstados: EstadoCoberturaResumen[] = Array.from(mapaEstados.values()).map((e) => ({
      idEstado: e.idEstado,
      estado: e.estado,
      totalMunicipios: e.municipiosIds.size,
      totalParroquias: e.totalParroquias,
      parroquiasSinHitos: e.parroquiasSinHitos,
      totalHitos: e.totalHitos,
      disponibles: e.disponibles,
      enRestauracion: e.enRestauracion,
      clausurados: e.clausurados,
      cerrados: e.cerrados,
      porcentajeCobertura:
        e.totalParroquias > 0
          ? Math.round(((e.totalParroquias - e.parroquiasSinHitos) / e.totalParroquias) * 100)
          : 0,
    }));

    const totalParroquias = parroquiasCompletas.length;
    const parroquiasSinHitos = parroquiasCompletas.filter((p) => p.sinHitos).length;
    const parroquias = soloSinHitos
      ? parroquiasCompletas.filter((p) => p.sinHitos)
      : parroquiasCompletas;

    return {
      generadoEn: new Date().toISOString(),
      filtros: {
        idEstado: consulta.idEstado ?? null,
        idMunicipio: consulta.idMunicipio ?? null,
        estadoOperativo: consulta.estadoOperativo ?? null,
        soloSinHitos,
        competencia: competenciaEfectiva,
      },
      totales: {
        totalEstados: resumenEstados.length,
        totalMunicipios: resumenMunicipios.length,
        totalParroquias,
        parroquiasSinHitos,
        municipiosSinHitos: resumenMunicipios.filter((m) => m.totalHitos === 0).length,
        porcentajeCoberturaParroquial:
          totalParroquias > 0
            ? Math.round(((totalParroquias - parroquiasSinHitos) / totalParroquias) * 100)
            : 0,
        totalHitos: parroquiasCompletas.reduce((acc, p) => acc + p.totalHitos, 0),
        disponibles: parroquiasCompletas.reduce((acc, p) => acc + p.disponibles, 0),
        enRestauracion: parroquiasCompletas.reduce((acc, p) => acc + p.enRestauracion, 0),
        clausurados: parroquiasCompletas.reduce((acc, p) => acc + p.clausurados, 0),
        cerrados: parroquiasCompletas.reduce((acc, p) => acc + p.cerrados, 0),
      },
      resumenEstados,
      resumenMunicipios,
      parroquias,
    };
  }

  // =========================================================================
  // [REP-05] COBERTURA DE REALIDAD AUMENTADA DE LOS HITOS
  // =========================================================================

  async generarReporteCoberturaRa(
    consulta: ConsultarReporteCoberturaRaDto,
    usuario: UsuarioSesion,
  ): Promise<ReporteCoberturaRaRespuesta> {
    const competenciaEfectiva: 'mia' | 'todas' =
      usuario.rol === Rol.ENTE_PUBLICO && consulta.competencia !== 'todas' ? 'mia' : 'todas';
    const soloSinAnclajes = consulta.soloSinAnclajes === 'true';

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
      condiciones.push(`e.id_estado = $${params.length}`);
    }
    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`m.id_municipio = $${params.length}`);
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

    const hitosFilas = await this.dataSource.query<
      {
        id_hito: string | number;
        nombre_hito: string;
        id_estado: string | number;
        nombre_estado: string;
        id_municipio: string | number;
        nombre_municipio: string;
        nombre_parroquia: string;
        categorias: string[] | null;
        estado_operativo: string;
        cantidad_puntos_ra: string | number;
        codigos_recursos_3d: string[] | null;
      }[]
    >(
      `
        SELECT h.id_hito,
               h.nombre_hito,
               e.id_estado,
               e.nombre_estado,
               m.id_municipio,
               m.nombre_municipio,
               pa.nombre_parroquia,
               COALESCE(
                 ARRAY_AGG(DISTINCT hc.categoria) FILTER (WHERE hc.categoria IS NOT NULL),
                 ARRAY[]::VARCHAR[]
               ) AS categorias,
               h.estado_operativo,
               COUNT(DISTINCT pg.id_punto_geoespacial) AS cantidad_puntos_ra,
               COALESCE(
                 ARRAY_AGG(DISTINCT pg.recurso_tridimensional)
                   FILTER (WHERE pg.recurso_tridimensional IS NOT NULL),
                 ARRAY[]::VARCHAR[]
               ) AS codigos_recursos_3d
        FROM hito h
        INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
        INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN hito_categoria hc ON hc.id_hito = h.id_hito
        LEFT JOIN punto_geoespacial pg ON pg.id_hito = h.id_hito
        ${whereSql}
        GROUP BY h.id_hito, h.nombre_hito, e.id_estado, e.nombre_estado,
                 m.id_municipio, m.nombre_municipio, pa.nombre_parroquia, h.estado_operativo
        ORDER BY e.nombre_estado ASC,
                 m.nombre_municipio ASC,
                 CASE WHEN COUNT(DISTINCT pg.id_punto_geoespacial) = 0 THEN 0 ELSE 1 END ASC,
                 COUNT(DISTINCT pg.id_punto_geoespacial) ASC,
                 h.nombre_hito ASC
      `,
      params,
    );

    const hitoIds = hitosFilas.map((h) => Number(h.id_hito));
    const puntosPorHito = new Map<number, PuntoAnclajeRaResumen[]>();

    if (hitoIds.length > 0) {
      const puntosFilas = await this.dataSource.query<
        {
          id_punto_geoespacial: string | number;
          id_hito: string | number;
          latitud: string | number;
          longitud: string | number;
          altitud_respecto_suelo: string | number;
          azimut: string | number;
          inclinacion: string | number;
          rotacion: string | number;
          radio_efectivo: string | number;
          escala_visualizacion: string | number;
          recurso_tridimensional: string;
        }[]
      >(
        `
          SELECT id_punto_geoespacial,
                 id_hito,
                 latitud,
                 longitud,
                 altitud_respecto_suelo,
                 azimut,
                 inclinacion,
                 rotacion,
                 radio_efectivo,
                 escala_visualizacion,
                 recurso_tridimensional
          FROM punto_geoespacial
          WHERE id_hito = ANY($1::numeric[])
          ORDER BY id_hito ASC, id_punto_geoespacial ASC
        `,
        [hitoIds],
      );

      for (const p of puntosFilas) {
        const idHito = Number(p.id_hito);
        const lista = puntosPorHito.get(idHito) ?? [];
        lista.push({
          idPunto: Number(p.id_punto_geoespacial),
          recursoTridimensional: p.recurso_tridimensional,
          latitud: Number(p.latitud),
          longitud: Number(p.longitud),
          altitudRespectoSuelo: Number(p.altitud_respecto_suelo),
          azimut: Number(p.azimut),
          inclinacion: Number(p.inclinacion),
          rotacion: Number(p.rotacion),
          radioEfectivo: Number(p.radio_efectivo),
          escalaVisualizacion: Number(p.escala_visualizacion),
        });
        puntosPorHito.set(idHito, lista);
      }
    }

    const hitosCompletos: HitoCoberturaRaItem[] = hitosFilas.map((h) => {
      const idHito = Number(h.id_hito);
      const cantidadPuntosAnclaje = Number(h.cantidad_puntos_ra ?? 0);
      return {
        idHito,
        nombreHito: h.nombre_hito,
        idEstado: Number(h.id_estado),
        estado: h.nombre_estado,
        idMunicipio: Number(h.id_municipio),
        municipio: h.nombre_municipio,
        parroquia: h.nombre_parroquia,
        categorias: Array.isArray(h.categorias) ? h.categorias : [],
        estadoOperativo: h.estado_operativo,
        tieneRa: cantidadPuntosAnclaje > 0,
        cantidadPuntosAnclaje,
        codigosRecursos3d: Array.isArray(h.codigos_recursos_3d) ? h.codigos_recursos_3d : [],
        puntosAnclaje: puntosPorHito.get(idHito) ?? [],
      };
    });

    const mapaMunicipios = new Map<number, MunicipioCoberturaRaResumen>();
    for (const h of hitosCompletos) {
      let mun = mapaMunicipios.get(h.idMunicipio);
      if (!mun) {
        mun = {
          idEstado: h.idEstado,
          estado: h.estado,
          idMunicipio: h.idMunicipio,
          municipio: h.municipio,
          totalHitos: 0,
          hitosConRa: 0,
          hitosSinRa: 0,
          totalPuntosAnclaje: 0,
          porcentajeCoberturaRa: 0,
        };
        mapaMunicipios.set(h.idMunicipio, mun);
      }
      mun.totalHitos += 1;
      mun.hitosConRa += h.tieneRa ? 1 : 0;
      mun.hitosSinRa += h.tieneRa ? 0 : 1;
      mun.totalPuntosAnclaje += h.cantidadPuntosAnclaje;
    }

    const resumenMunicipios = Array.from(mapaMunicipios.values()).map((m) => ({
      ...m,
      porcentajeCoberturaRa:
        m.totalHitos > 0 ? Math.round((m.hitosConRa / m.totalHitos) * 100) : 0,
    }));

    const totalHitos = hitosCompletos.length;
    const hitosConRa = hitosCompletos.filter((h) => h.tieneRa).length;
    const hitosSinRa = totalHitos - hitosConRa;
    const hitosDisponiblesSinRa = hitosCompletos.filter(
      (h) => !h.tieneRa && h.estadoOperativo === 'disponible',
    ).length;
    const totalPuntosAnclaje = hitosCompletos.reduce(
      (acc, h) => acc + h.cantidadPuntosAnclaje,
      0,
    );

    const hitos = soloSinAnclajes
      ? hitosCompletos.filter((h) => !h.tieneRa)
      : hitosCompletos;

    return {
      generadoEn: new Date().toISOString(),
      filtros: {
        idEstado: consulta.idEstado ?? null,
        idMunicipio: consulta.idMunicipio ?? null,
        categoria: consulta.categoria ?? null,
        estadoOperativo: consulta.estadoOperativo ?? null,
        soloSinAnclajes,
        competencia: competenciaEfectiva,
      },
      totales: {
        totalHitos,
        hitosConRa,
        hitosSinRa,
        hitosDisponiblesSinRa,
        totalPuntosAnclaje,
        porcentajeCoberturaRa:
          totalHitos > 0 ? Math.round((hitosConRa / totalHitos) * 100) : 0,
      },
      resumenMunicipios,
      hitos,
    };
  }

  // =========================================================================
  // [REP-06] HISTORIAL DEL VISITANTE
  // =========================================================================

  async generarReporteHistorialVisitante(
    consulta: ConsultarReporteHistorialVisitanteDto,
    usuario: UsuarioSesion,
  ): Promise<ReporteHistorialVisitanteRespuesta> {
    if (consulta.desde && consulta.hasta && consulta.desde > consulta.hasta) {
      throw new BadRequestException('La fecha inicial no puede ser posterior a la fecha final.');
    }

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
        id_perfil: string | number;
        cedula_pasaporte: string;
        nombres: string;
        apellidos: string;
        estado_cuenta: string;
        codigo_pasaporte: string | null;
      }[]
    >(
      `
        SELECT v.id_visitante,
               v.id_perfil,
               v.cedula_pasaporte,
               v.nombres,
               v.apellidos,
               v.estado_cuenta,
               pt.codigo_pasaporte
        FROM visitante v
        LEFT JOIN pasaporte_turistico pt ON pt.id_visitante = v.id_visitante
        WHERE v.id_visitante = $1
        LIMIT 1
      `,
      [idVisitanteObjetivo],
    );

    if (baseFilas.length === 0) {
      throw new NotFoundException('No se encontró el visitante solicitado.');
    }

    const base = baseFilas[0];
    const idPerfilVisitante = Number(base.id_perfil);
    const tipoRegistro = consulta.tipoRegistro ?? 'todos';

    const filtroFechaRec = this.construirRangoFecha(
      'COALESCE(CAST(r.fecha_completado AS DATE), lp.ultima_fecha_paso)',
      consulta.desde,
      consulta.hasta,
      [idVisitanteObjetivo],
    );
    const filtroFechaPaso = this.construirRangoFecha(
      'CAST(p.fecha_paso AS DATE)',
      consulta.desde,
      consulta.hasta,
      [idVisitanteObjetivo],
    );
    const filtroFechaCred = this.construirRangoFecha(
      'CAST(cd.fecha_credencial AS DATE)',
      consulta.desde,
      consulta.hasta,
      [idVisitanteObjetivo],
    );
    const filtroFechaResena = this.construirRangoFecha(
      'CAST(ee.fecha_emision AS DATE)',
      consulta.desde,
      consulta.hasta,
      [idVisitanteObjetivo],
    );
    const filtroFechaInc = this.construirRangoFecha(
      'CAST(rr.fecha_deteccion AS DATE)',
      consulta.desde,
      consulta.hasta,
      [idPerfilVisitante],
    );

    const [recorridosFilas, pasosFilas, credencialesFilas, resenasFilas, incidenciasFilas] =
      await Promise.all([
        this.dataSource.query<
          {
            id_recorrido: string | number;
            id_ruta_turistica: string | number;
            nombre_recorrido: string;
            nombre_municipio: string;
            nombre_estado: string;
            completado: boolean;
            fecha_referencia: Date | string | null;
          }[]
        >(
          `
            SELECT r.id_recorrido,
                   rt.id_ruta_turistica,
                   rt.nombre_recorrido,
                   m.nombre_municipio,
                   e.nombre_estado,
                   r.completado,
                   COALESCE(CAST(r.fecha_completado AS DATE), lp.ultima_fecha_paso) AS fecha_referencia
            FROM recorrido r
            INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = r.id_ruta_turistica
            INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
            INNER JOIN estado e ON e.id_estado = m.id_estado
            LEFT JOIN LATERAL (
              SELECT MAX(CAST(p.fecha_paso AS DATE)) AS ultima_fecha_paso
              FROM conforma c
              INNER JOIN paso p ON p.id_hito = c.id_hito
                AND p.id_visitante = r.id_visitante
                AND p.validado = TRUE
              WHERE c.id_ruta_turistica = r.id_ruta_turistica
            ) lp ON TRUE
            WHERE r.id_visitante = $1
            ${filtroFechaRec.sqlExtra}
            ORDER BY fecha_referencia DESC NULLS LAST, r.id_recorrido DESC
          `,
          filtroFechaRec.params,
        ),
        this.dataSource.query<
          {
            id_paso: string | number;
            id_hito: string | number;
            nombre_hito: string;
            nombre_parroquia: string;
            nombre_municipio: string;
            nombre_estado: string;
            fecha_paso: Date | string;
            hora_paso: string;
          }[]
        >(
          `
            SELECT p.id_paso,
                   h.id_hito,
                   h.nombre_hito,
                   pa.nombre_parroquia,
                   m.nombre_municipio,
                   e.nombre_estado,
                   p.fecha_paso,
                   TO_CHAR(p.hora_paso, 'HH24:MI:SS') AS hora_paso
            FROM paso p
            INNER JOIN hito h ON h.id_hito = p.id_hito
            INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
            INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
            INNER JOIN estado e ON e.id_estado = m.id_estado
            WHERE p.id_visitante = $1
              AND p.validado = TRUE
            ${filtroFechaPaso.sqlExtra}
            ORDER BY p.fecha_paso DESC, p.hora_paso DESC, p.id_paso DESC
          `,
          filtroFechaPaso.params,
        ),
        this.dataSource.query<
          {
            id_credencial_digital: string | number;
            codigo_credencial: string;
            fecha_credencial: Date | string;
            hora_credencial: string;
            monto_abonado: string | number;
            cantidad_beneficiarios: string | number;
            estado_pase: string;
            id_hito: string | number | null;
            nombre_hito: string | null;
            ubicacion_hito: string | null;
            id_experiencia_turistica: string | number | null;
            titulo_experiencia: string | null;
            id_ruta_turistica: string | number | null;
            nombre_recorrido: string | null;
            ubicacion_ruta: string | null;
            fecha_hora_canje: Date | string | null;
          }[]
        >(
          `
            SELECT cd.id_credencial_digital,
                   cd.codigo_credencial,
                   cd.fecha_credencial,
                   TO_CHAR(cd.hora_credencial, 'HH24:MI:SS') AS hora_credencial,
                   cd.monto_abonado,
                   cd.cantidad_beneficiarios,
                   cd.estado_pase,
                   cd.id_hito,
                   h.nombre_hito,
                   CASE
                     WHEN h.id_hito IS NOT NULL THEN pa.nombre_parroquia || ', ' || mh.nombre_municipio || ' (' || eh.nombre_estado || ')'
                     ELSE NULL
                   END AS ubicacion_hito,
                   cd.id_experiencia_turistica,
                   et.titulo AS titulo_experiencia,
                   et.id_ruta_turistica,
                   rt.nombre_recorrido,
                   CASE
                     WHEN rt.id_ruta_turistica IS NOT NULL THEN mr.nombre_municipio || ' (' || er.nombre_estado || ')'
                     ELSE NULL
                   END AS ubicacion_ruta,
                   cd.fecha_hora_canje
            FROM credencial_digital cd
            LEFT JOIN hito h ON h.id_hito = cd.id_hito
            LEFT JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
            LEFT JOIN municipio mh ON mh.id_municipio = pa.id_municipio
            LEFT JOIN estado eh ON eh.id_estado = mh.id_estado
            LEFT JOIN experiencia_turistica et ON et.id_experiencia_turistica = cd.id_experiencia_turistica
            LEFT JOIN ruta_turistica rt ON rt.id_ruta_turistica = et.id_ruta_turistica
            LEFT JOIN municipio mr ON mr.id_municipio = rt.id_municipio
            LEFT JOIN estado er ON er.id_estado = mr.id_estado
            WHERE cd.id_visitante = $1
            ${filtroFechaCred.sqlExtra}
            ORDER BY cd.fecha_credencial DESC, cd.hora_credencial DESC, cd.id_credencial_digital DESC
          `,
          filtroFechaCred.params,
        ),
        this.dataSource.query<
          {
            id_evaluacion_experiencia: string | number;
            codigo_resenia: string;
            calificacion: string | number;
            indice_seguridad: string | number;
            fecha_emision: Date | string;
            estado_resenia: string;
            id_hito: string | number | null;
            nombre_hito: string | null;
            id_ruta_turistica: string | number | null;
            nombre_recorrido: string | null;
          }[]
        >(
          `
            SELECT ee.id_evaluacion_experiencia,
                   ee.codigo_resenia,
                   ee.calificacion,
                   ee.indice_seguridad,
                   ee.fecha_emision,
                   ee.estado_resenia,
                   ee.id_hito,
                   h.nombre_hito,
                   ee.id_ruta_turistica,
                   rt.nombre_recorrido
            FROM evaluacion_experiencia ee
            LEFT JOIN hito h ON h.id_hito = ee.id_hito
            LEFT JOIN ruta_turistica rt ON rt.id_ruta_turistica = ee.id_ruta_turistica
            WHERE ee.id_visitante = $1
            ${filtroFechaResena.sqlExtra}
            ORDER BY ee.fecha_emision DESC, ee.id_evaluacion_experiencia DESC
          `,
          filtroFechaResena.params,
        ),
        this.dataSource.query<
          {
            id_reporte_ruta: string | number;
            numero_reporte: string | number;
            fecha_deteccion: Date | string;
            estado_operativo: string;
            nivel_severidad: string;
            id_hito: string | number | null;
            nombre_hito: string | null;
            codigo_via: string | null;
          }[]
        >(
          `
            SELECT rr.id_reporte_ruta,
                   rr.numero_reporte,
                   rr.fecha_deteccion,
                   rr.estado_operativo,
                   rr.nivel_severidad,
                   rr.id_hito,
                   h.nombre_hito,
                   inf.codigo_via
            FROM reporte_ruta rr
            LEFT JOIN hito h ON h.id_hito = rr.id_hito
            LEFT JOIN infraestructura_fisica inf ON inf.id_infraestructura_fisica = rr.id_infraestructura_fisica
            WHERE rr.id_perfil_genera = $1
            ${filtroFechaInc.sqlExtra}
            ORDER BY rr.fecha_deteccion DESC, rr.id_reporte_ruta DESC
          `,
          filtroFechaInc.params,
        ),
      ]);

    const resenaPorHito = new Map<number, { codigoResenia: string; calificacion: number }>();
    const resenaPorRuta = new Map<number, { codigoResenia: string; calificacion: number }>();
    const resenas: ResenaHistorialItem[] = resenasFilas.map((r) => {
      const esHito = r.id_hito !== null;
      const calificacion = Number(r.calificacion);
      if (esHito) {
        const idHito = Number(r.id_hito);
        if (!resenaPorHito.has(idHito)) {
          resenaPorHito.set(idHito, { codigoResenia: r.codigo_resenia, calificacion });
        }
      } else if (r.id_ruta_turistica !== null) {
        const idRuta = Number(r.id_ruta_turistica);
        if (!resenaPorRuta.has(idRuta)) {
          resenaPorRuta.set(idRuta, { codigoResenia: r.codigo_resenia, calificacion });
        }
      }
      return {
        idEvaluacion: Number(r.id_evaluacion_experiencia),
        codigoResenia: r.codigo_resenia,
        fechaEmision: this.aFechaIsoCorta(r.fecha_emision) ?? '',
        tipoDestino: esHito ? 'hito' : 'ruta',
        nombreDestino: esHito
          ? (r.nombre_hito ?? 'Hito patrimonial')
          : (r.nombre_recorrido ?? 'Ruta turística'),
        calificacion,
        indiceSeguridad: Number(r.indice_seguridad),
        estadoResenia: r.estado_resenia,
      };
    });

    const credenciales: CredencialHistorialItem[] = credencialesFilas.map((c) => {
      const esHito = c.id_hito !== null;
      return {
        idCredencial: Number(c.id_credencial_digital),
        codigoCredencial: c.codigo_credencial,
        fechaCredencial: this.aFechaIsoCorta(c.fecha_credencial) ?? '',
        horaCredencial: String(c.hora_credencial),
        tipoDestino: esHito ? 'hito' : 'experiencia',
        nombreDestino: esHito
          ? (c.nombre_hito ?? 'Hito patrimonial')
          : (c.titulo_experiencia ?? c.nombre_recorrido ?? 'Experiencia promocional'),
        estadoPase: c.estado_pase,
        cantidadBeneficiarios: Number(c.cantidad_beneficiarios),
        montoAbonado: Number(c.monto_abonado),
        fechaHoraCanje: c.fecha_hora_canje ? new Date(c.fecha_hora_canje).toISOString() : null,
      };
    });

    const incidenciasReportadas: IncidenciaHistorialItem[] = incidenciasFilas.map((i) => ({
      idReporte: Number(i.id_reporte_ruta),
      numeroReporte: Number(i.numero_reporte),
      fechaDeteccion: this.aFechaIsoCorta(i.fecha_deteccion) ?? '',
      tipoAfectado: i.id_hito !== null ? 'hito' : 'via',
      nombreAfectado:
        i.id_hito !== null ? (i.nombre_hito ?? 'Hito patrimonial') : (i.codigo_via ?? 'Vía'),
      nivelSeveridad: i.nivel_severidad,
      estadoOperativo: i.estado_operativo,
    }));

    const credencialesConsumidas = new Set<number>();
    const registrosCrudos: RegistroHistorialMensualItem[] = [];

    for (const r of recorridosFilas) {
      const idRuta = Number(r.id_ruta_turistica);
      const fecha = this.aFechaIsoCorta(r.fecha_referencia) ?? 'Sin fecha';
      const resena = resenaPorRuta.get(idRuta);

      const credAsociada = credencialesFilas.find((c) => {
        const idCred = Number(c.id_credencial_digital);
        return (
          !credencialesConsumidas.has(idCred) &&
          c.id_ruta_turistica !== null &&
          Number(c.id_ruta_turistica) === idRuta &&
          c.estado_pase !== 'cancelado'
        );
      });

      if (credAsociada) {
        credencialesConsumidas.add(Number(credAsociada.id_credencial_digital));
      }

      registrosCrudos.push({
        idRegistro: `recorrido-${Number(r.id_recorrido)}`,
        fecha,
        tipo: 'recorrido',
        nombreDestino: r.nombre_recorrido,
        ubicacion: `${r.nombre_municipio} (${r.nombre_estado})`,
        rutaCompletada: Boolean(r.completado),
        evaluacionEmitida: Boolean(resena),
        codigoResenia: resena?.codigoResenia ?? null,
        calificacion: resena?.calificacion ?? null,
        codigoCredencial: credAsociada?.codigo_credencial ?? null,
        estadoPase: credAsociada?.estado_pase ?? null,
        cantidadBeneficiarios: credAsociada
          ? Number(credAsociada.cantidad_beneficiarios)
          : null,
        montoAbonado: credAsociada ? Number(credAsociada.monto_abonado) : 0,
      });
    }

    for (const p of pasosFilas) {
      const idHito = Number(p.id_hito);
      const fecha = this.aFechaIsoCorta(p.fecha_paso) ?? 'Sin fecha';
      const resena = resenaPorHito.get(idHito);

      const credExacta = credencialesFilas.find((c) => {
        const idCred = Number(c.id_credencial_digital);
        return (
          !credencialesConsumidas.has(idCred) &&
          c.id_hito !== null &&
          Number(c.id_hito) === idHito &&
          this.aFechaIsoCorta(c.fecha_credencial) === fecha &&
          c.estado_pase !== 'cancelado'
        );
      });
      const credAsociada =
        credExacta ??
        credencialesFilas.find((c) => {
          const idCred = Number(c.id_credencial_digital);
          return (
            !credencialesConsumidas.has(idCred) &&
            c.id_hito !== null &&
            Number(c.id_hito) === idHito &&
            c.estado_pase !== 'cancelado'
          );
        });

      if (credAsociada) {
        credencialesConsumidas.add(Number(credAsociada.id_credencial_digital));
      }

      registrosCrudos.push({
        idRegistro: `paso-${Number(p.id_paso)}`,
        fecha,
        tipo: 'hito',
        nombreDestino: p.nombre_hito,
        ubicacion: `${p.nombre_parroquia}, ${p.nombre_municipio} (${p.nombre_estado})`,
        rutaCompletada: null,
        evaluacionEmitida: Boolean(resena),
        codigoResenia: resena?.codigoResenia ?? null,
        calificacion: resena?.calificacion ?? null,
        codigoCredencial: credAsociada?.codigo_credencial ?? null,
        estadoPase: credAsociada?.estado_pase ?? null,
        cantidadBeneficiarios: credAsociada
          ? Number(credAsociada.cantidad_beneficiarios)
          : null,
        montoAbonado: credAsociada ? Number(credAsociada.monto_abonado) : 0,
      });
    }

    for (const c of credencialesFilas) {
      const idCred = Number(c.id_credencial_digital);
      if (credencialesConsumidas.has(idCred)) {
        continue;
      }
      const esHito = c.id_hito !== null;
      const fecha = this.aFechaIsoCorta(c.fecha_credencial) ?? 'Sin fecha';
      const resena = esHito
        ? resenaPorHito.get(Number(c.id_hito))
        : c.id_ruta_turistica !== null
          ? resenaPorRuta.get(Number(c.id_ruta_turistica))
          : undefined;

      registrosCrudos.push({
        idRegistro: `credencial-${idCred}`,
        fecha,
        tipo: 'credencial',
        nombreDestino: esHito
          ? (c.nombre_hito ?? 'Hito patrimonial')
          : (c.titulo_experiencia ?? c.nombre_recorrido ?? 'Experiencia promocional'),
        ubicacion: esHito
          ? (c.ubicacion_hito ?? 'Ubicación patrimonial')
          : (c.ubicacion_ruta ?? 'Experiencia promocional'),
        rutaCompletada: null,
        evaluacionEmitida: Boolean(resena),
        codigoResenia: resena?.codigoResenia ?? null,
        calificacion: resena?.calificacion ?? null,
        codigoCredencial: c.codigo_credencial,
        estadoPase: c.estado_pase,
        cantidadBeneficiarios: Number(c.cantidad_beneficiarios),
        montoAbonado: c.estado_pase === 'cancelado' ? 0 : Number(c.monto_abonado),
      });
    }

    const registrosFiltrados = registrosCrudos.filter((reg) => {
      if (tipoRegistro === 'recorrido') return reg.tipo === 'recorrido';
      if (tipoRegistro === 'visita') return reg.tipo === 'hito';
      if (tipoRegistro === 'credencial') return reg.tipo === 'credencial';
      return true;
    });

    registrosFiltrados.sort((a, b) => {
      if (a.fecha === 'Sin fecha' && b.fecha !== 'Sin fecha') return 1;
      if (b.fecha === 'Sin fecha' && a.fecha !== 'Sin fecha') return -1;
      return b.fecha.localeCompare(a.fecha);
    });

    const mapaMeses = new Map<string, MesHistorialVisitante>();
    for (const reg of registrosFiltrados) {
      const claveMes = reg.fecha === 'Sin fecha' ? 'sin-fecha' : reg.fecha.slice(0, 7);
      let grupo = mapaMeses.get(claveMes);
      if (!grupo) {
        grupo = {
          claveMes,
          etiquetaMes: this.formatearEtiquetaMes(claveMes),
          rutasCompletadas: 0,
          hitosVisitados: 0,
          montoAbonado: 0,
          registros: [],
        };
        mapaMeses.set(claveMes, grupo);
      }
      if (reg.tipo === 'recorrido' && reg.rutaCompletada) {
        grupo.rutasCompletadas += 1;
      }
      if (reg.tipo === 'hito') {
        grupo.hitosVisitados += 1;
      }
      grupo.montoAbonado = Number((grupo.montoAbonado + reg.montoAbonado).toFixed(2));
      grupo.registros.push(reg);
    }

    const montoTotalAbonado = Number(
      credenciales
        .filter((c) => c.estadoPase !== 'cancelado')
        .reduce((acc, c) => acc + c.montoAbonado, 0)
        .toFixed(2),
    );

    return {
      generadoEn: new Date().toISOString(),
      filtros: {
        idVisitante: idVisitanteObjetivo,
        desde: consulta.desde ?? null,
        hasta: consulta.hasta ?? null,
        tipoRegistro,
      },
      visitante: {
        id: Number(base.id_visitante),
        cedulaPasaporte: base.cedula_pasaporte,
        nombreCompleto: `${base.nombres} ${base.apellidos}`.trim(),
        codigoPasaporte: base.codigo_pasaporte ?? 'Sin pasaporte',
        estadoCuenta: base.estado_cuenta,
      },
      totales: {
        rutasCompletadas: recorridosFilas.filter((r) => Boolean(r.completado)).length,
        rutasEnCurso: recorridosFilas.filter((r) => !r.completado).length,
        hitosVisitados: pasosFilas.length,
        credencialesEmitidas: credenciales.length,
        credencialesCanjeadas: credenciales.filter((c) => c.estadoPase === 'canjeado').length,
        evaluacionesEmitidas: resenas.length,
        incidenciasReportadas: incidenciasReportadas.length,
        montoTotalAbonado,
      },
      meses: Array.from(mapaMeses.values()),
      credenciales,
      resenas,
      incidenciasReportadas,
    };
  }

  private construirRangoFecha(
    expresionFecha: string,
    desde: string | undefined,
    hasta: string | undefined,
    baseParams: unknown[],
  ): { sqlExtra: string; params: unknown[] } {
    const params = [...baseParams];
    const partes: string[] = [];

    if (desde) {
      params.push(desde);
      partes.push(`AND ${expresionFecha} >= CAST($${params.length} AS DATE)`);
    }
    if (hasta) {
      params.push(hasta);
      partes.push(`AND ${expresionFecha} <= CAST($${params.length} AS DATE)`);
    }

    return {
      sqlExtra: partes.join(' '),
      params,
    };
  }

  private aFechaIsoCorta(valor: Date | string | null | undefined): string | null {
    if (valor === null || valor === undefined) {
      return null;
    }
    if (valor instanceof Date) {
      if (Number.isNaN(valor.getTime())) {
        return null;
      }
      const y = valor.getUTCFullYear();
      const m = String(valor.getUTCMonth() + 1).padStart(2, '0');
      const d = String(valor.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    const texto = String(valor).trim();
    return texto.length >= 10 ? texto.slice(0, 10) : null;
  }

  private formatearEtiquetaMes(claveMes: string): string {
    if (claveMes === 'sin-fecha' || !/^\d{4}-\d{2}$/.test(claveMes)) {
      return 'Sin fecha registrada';
    }
    const [anio, mesStr] = claveMes.split('-');
    const indice = Number(mesStr) - 1;
    const nombreMes = MESES_ES[indice] ?? mesStr;
    return `${nombreMes} ${anio}`;
  }
}
