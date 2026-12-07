import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import { esCodigoPg } from '../../../common/utils/postgres-error.util.js';
import type {
  ActualizarRutaDto,
  CambiarEstadoRutaDto,
  ConsultarEtaDto,
  ConsultarRutasDto,
  CrearRutaDto,
  SortRuta,
} from '../dto/ruta.dto.js';
import type {
  CalculoEtaRuta,
  CatalogosRutasRespuesta,
  CoberturaRuta,
  EstadoRuta,
  ExperienciaRutaItem,
  GuiaRutaItem,
  IncidenciaActivaRuta,
  PasoSecuenciaUnificada,
  RutaDetalle,
  RutaPorHitoItem,
  RutaResumen,
  ViaRutaItem,
} from '../models/ruta.model.js';

interface FilaRuta {
  id_ruta_turistica: string | number;
  id_municipio: string | number;
  nombre_municipio: string;
  id_estado: string | number;
  nombre_estado: string;
  nombre_recorrido: string;
  duracion: string | number;
  nivel_dificultad: string;
  recorridos_realizados: string | number;
  preferencia_transporte: string | null;
  hora_inicio: string | null;
  estado_ruta: EstadoRuta;
  id_visitante_creador: string | number | null;
  creador_nombre: string | null;
  categorias: string[] | null;
  total_hitos: string | number;
  total_paradas: string | number;
  es_favorita: boolean;
  asignada_guia: boolean;
  hitos_sellados: string | number | null;
}

interface FilaTotal {
  total: string | number;
}

type EjecutorSql = Pick<EntityManager, 'query'>;

const ORDEN_RUTAS_SQL: Record<SortRuta, string> = {
  nombre: 'rt.nombre_recorrido',
  duracion: 'rt.duracion',
  dificultad: 'rt.nivel_dificultad',
  recorridosRealizados: 'rt.recorridos_realizados',
  municipio: 'm.nombre_municipio',
  estadoRuta: 'rt.estado_ruta',
  id: 'rt.id_ruta_turistica',
};

const FACTOR_MODO_TRANSPORTE: Record<string, number> = {
  'a pie': 1.0,
  'transporte público': 0.9,
  'vehículo adaptado': 0.85,
  bicicleta: 0.75,
};

/**
 * Servicio de rutas turísticas fijas y dinámicas (`[REQ-08]`), itinerarios de guía (`[REQ-09]`),
 * cobertura (`[REQ-26]`), favoritas (`[REQ-27]`) y cálculo dinámico de ETA (`[REQ-30]`).
 */
@Injectable()
export class RutasService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async listarRutas(
    consulta: ConsultarRutasDto,
    usuario: UsuarioSesion,
  ): Promise<ResultadoPaginado<RutaResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 20;
    const sortBy: SortRuta = consulta.sortBy ?? 'nombre';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const esVisitante = usuario.rol === Rol.VISITANTE;
    const esGuia = usuario.rol === Rol.GUIA;
    const idVisitante = esVisitante ? usuario.id : 0;
    const idGuia = esGuia ? usuario.id : 0;

    const params: unknown[] = [];
    const condiciones: string[] = [];

    if (consulta.estadoRuta) {
      params.push(consulta.estadoRuta);
      condiciones.push(`rt.estado_ruta = $${params.length}`);
    } else if (usuario.rol !== Rol.ADMINISTRADOR) {
      condiciones.push(`rt.estado_ruta = 'activa'`);
    }

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`m.id_estado = $${params.length}`);
    }

    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`rt.id_municipio = $${params.length}`);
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

    if (consulta.dificultad) {
      params.push(consulta.dificultad);
      condiciones.push(`rt.nivel_dificultad = $${params.length}`);
    }

    if (consulta.tipo === 'fija') {
      condiciones.push(`rt.id_visitante_creador IS NULL`);
    } else if (consulta.tipo === 'dinamica') {
      condiciones.push(`rt.id_visitante_creador IS NOT NULL`);
    }

    if (consulta.soloFavoritas === 'true' && esVisitante) {
      params.push(idVisitante);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM ruta_favorita rf_f
          WHERE rf_f.id_ruta_turistica = rt.id_ruta_turistica
            AND rf_f.id_visitante = $${params.length}
        )
      `);
    }

    if (consulta.soloMias === 'true' && esVisitante) {
      params.push(idVisitante);
      condiciones.push(`rt.id_visitante_creador = $${params.length}`);
    }

    if (consulta.soloAsignadas === 'true' && esGuia) {
      params.push(idGuia);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM sirve sr_f
          WHERE sr_f.id_ruta_turistica = rt.id_ruta_turistica
            AND sr_f.id_guia = $${params.length}
        )
      `);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`
        (rt.nombre_recorrido ILIKE $${idx}
         OR m.nombre_municipio ILIKE $${idx}
         OR e.nombre_estado ILIKE $${idx}
         OR EXISTS (
           SELECT 1
           FROM conforma c_q
           INNER JOIN hito h_q ON h_q.id_hito = c_q.id_hito
           WHERE c_q.id_ruta_turistica = rt.id_ruta_turistica
             AND h_q.nombre_hito ILIKE $${idx}
         ))
      `);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM ruta_turistica rt
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_RUTAS_SQL[sortBy];
    const idxVisitante = params.length + 1;
    const idxGuia = params.length + 2;
    const idxLimit = params.length + 3;
    const idxOffset = params.length + 4;

    const filas = await this.dataSource.query<FilaRuta[]>(
      `
        SELECT rt.id_ruta_turistica,
               rt.id_municipio,
               m.nombre_municipio,
               e.id_estado,
               e.nombre_estado,
               rt.nombre_recorrido,
               rt.duracion,
               rt.nivel_dificultad,
               rt.recorridos_realizados,
               rt.preferencia_transporte,
               TO_CHAR(rt.hora_inicio, 'HH24:MI:SS') AS hora_inicio,
               rt.estado_ruta,
               rt.id_visitante_creador,
               NULLIF(TRIM(COALESCE(v.nombres, '') || ' ' || COALESCE(v.apellidos, '')), '') AS creador_nombre,
               COALESCE(
                 (
                   SELECT ARRAY_AGG(DISTINCT hc.categoria ORDER BY hc.categoria)
                   FROM conforma c_c
                   INNER JOIN hito_categoria hc ON hc.id_hito = c_c.id_hito
                   WHERE c_c.id_ruta_turistica = rt.id_ruta_turistica
                 ),
                 ARRAY[]::VARCHAR[]
               ) AS categorias,
               (SELECT COUNT(*) FROM conforma c_h WHERE c_h.id_ruta_turistica = rt.id_ruta_turistica) AS total_hitos,
               (SELECT COUNT(*) FROM usa u_p WHERE u_p.id_ruta_turistica = rt.id_ruta_turistica) AS total_paradas,
               ($${idxVisitante} > 0 AND EXISTS (
                 SELECT 1 FROM ruta_favorita rf WHERE rf.id_ruta_turistica = rt.id_ruta_turistica AND rf.id_visitante = $${idxVisitante}
               )) AS es_favorita,
               ($${idxGuia} > 0 AND EXISTS (
                 SELECT 1 FROM sirve sr WHERE sr.id_ruta_turistica = rt.id_ruta_turistica AND sr.id_guia = $${idxGuia}
               )) AS asignada_guia,
               CASE WHEN $${idxVisitante} > 0 THEN (
                 SELECT COUNT(DISTINCT c_s.id_hito)
                 FROM conforma c_s
                 INNER JOIN paso p_s ON p_s.id_hito = c_s.id_hito AND p_s.id_visitante = $${idxVisitante} AND p_s.validado = TRUE
                 WHERE c_s.id_ruta_turistica = rt.id_ruta_turistica
               ) ELSE NULL END AS hitos_sellados
        FROM ruta_turistica rt
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN visitante v ON v.id_visitante = rt.id_visitante_creador
        ${whereSql}
        ORDER BY ${columnaOrden} ${order}, rt.id_ruta_turistica ASC
        LIMIT $${idxLimit} OFFSET $${idxOffset}
      `,
      [...params, idVisitante, idGuia, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearRutaResumen(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async obtenerRutaDetalle(
    idRuta: number,
    usuario: UsuarioSesion,
    consultaEta: ConsultarEtaDto = {},
  ): Promise<RutaDetalle> {
    const idVisitante = usuario.rol === Rol.VISITANTE ? usuario.id : 0;
    const idGuia = usuario.rol === Rol.GUIA ? usuario.id : 0;

    const baseFilas = await this.dataSource.query<FilaRuta[]>(
      `
        SELECT rt.id_ruta_turistica,
               rt.id_municipio,
               m.nombre_municipio,
               e.id_estado,
               e.nombre_estado,
               rt.nombre_recorrido,
               rt.duracion,
               rt.nivel_dificultad,
               rt.recorridos_realizados,
               rt.preferencia_transporte,
               TO_CHAR(rt.hora_inicio, 'HH24:MI:SS') AS hora_inicio,
               rt.estado_ruta,
               rt.id_visitante_creador,
               NULLIF(TRIM(COALESCE(v.nombres, '') || ' ' || COALESCE(v.apellidos, '')), '') AS creador_nombre,
               COALESCE(
                 (
                   SELECT ARRAY_AGG(DISTINCT hc.categoria ORDER BY hc.categoria)
                   FROM conforma c_c
                   INNER JOIN hito_categoria hc ON hc.id_hito = c_c.id_hito
                   WHERE c_c.id_ruta_turistica = rt.id_ruta_turistica
                 ),
                 ARRAY[]::VARCHAR[]
               ) AS categorias,
               (SELECT COUNT(*) FROM conforma c_h WHERE c_h.id_ruta_turistica = rt.id_ruta_turistica) AS total_hitos,
               (SELECT COUNT(*) FROM usa u_p WHERE u_p.id_ruta_turistica = rt.id_ruta_turistica) AS total_paradas,
               ($1 > 0 AND EXISTS (
                 SELECT 1 FROM ruta_favorita rf WHERE rf.id_ruta_turistica = rt.id_ruta_turistica AND rf.id_visitante = $1
               )) AS es_favorita,
               ($2 > 0 AND EXISTS (
                 SELECT 1 FROM sirve sr WHERE sr.id_ruta_turistica = rt.id_ruta_turistica AND sr.id_guia = $2
               )) AS asignada_guia,
               CASE WHEN $1 > 0 THEN (
                 SELECT COUNT(DISTINCT c_s.id_hito)
                 FROM conforma c_s
                 INNER JOIN paso p_s ON p_s.id_hito = c_s.id_hito AND p_s.id_visitante = $1 AND p_s.validado = TRUE
                 WHERE c_s.id_ruta_turistica = rt.id_ruta_turistica
               ) ELSE NULL END AS hitos_sellados
        FROM ruta_turistica rt
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN visitante v ON v.id_visitante = rt.id_visitante_creador
        WHERE rt.id_ruta_turistica = $3
        LIMIT 1
      `,
      [idVisitante, idGuia, idRuta],
    );

    if (baseFilas.length === 0) {
      throw new NotFoundException('No se encontró la ruta turística especificada.');
    }

    const resumen = this.mapearRutaResumen(baseFilas[0]);

    const [
      hitosFilas,
      paradasFilas,
      viasFilas,
      guiasFilas,
      experienciasFilas,
      incidenciasFilas,
      recorridoFilas,
    ] = await Promise.all([
      this.dataSource.query<
        {
          id_hito: string | number;
          nombre_hito: string;
          estado_operativo: string;
          orden: string | number;
          nombre_parroquia: string;
          nombre_municipio: string;
          nombre_estado: string;
          latitud: string | number;
          longitud: string | number;
          elevacion_sobre_nivel_mar: string | number;
          altura_dentro_estructura: string | number;
          categorias: string[] | null;
          sellado: boolean;
        }[]
      >(
        `
          SELECT h.id_hito,
                 h.nombre_hito,
                 h.estado_operativo,
                 c.orden,
                 pa.nombre_parroquia,
                 mu.nombre_municipio,
                 es.nombre_estado,
                 ug.latitud,
                 ug.longitud,
                 ug.elevacion_sobre_nivel_mar,
                 ug.altura_dentro_estructura,
                 COALESCE(
                   ARRAY_AGG(DISTINCT hc.categoria) FILTER (WHERE hc.categoria IS NOT NULL),
                   ARRAY[]::VARCHAR[]
                 ) AS categorias,
                 ($1 > 0 AND EXISTS (
                   SELECT 1 FROM paso p WHERE p.id_visitante = $1 AND p.id_hito = h.id_hito AND p.validado = TRUE
                 )) AS sellado
          FROM conforma c
          INNER JOIN hito h ON h.id_hito = c.id_hito
          INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
          INNER JOIN municipio mu ON mu.id_municipio = pa.id_municipio
          INNER JOIN estado es ON es.id_estado = mu.id_estado
          INNER JOIN ubicacion_geografica ug ON ug.id_ubicacion_geografica = h.id_ubicacion_geografica
          LEFT JOIN hito_categoria hc ON hc.id_hito = h.id_hito
          WHERE c.id_ruta_turistica = $2
          GROUP BY h.id_hito, h.nombre_hito, h.estado_operativo, c.orden,
                   pa.nombre_parroquia, mu.nombre_municipio, es.nombre_estado,
                   ug.latitud, ug.longitud, ug.elevacion_sobre_nivel_mar, ug.altura_dentro_estructura
          ORDER BY c.orden ASC
        `,
        [idVisitante, idRuta],
      ),
      this.dataSource.query<
        {
          id_parada_transporte: string | number;
          codigo_del_terminal: string;
          nombre_parada: string;
          modalidad_transporte: string;
          estado_disponibilidad: string;
          frecuencia_promedio_paso: string | number | null;
          orden_parada: string | number;
        }[]
      >(
        `
          SELECT pt.id_parada_transporte,
                 pt.codigo_del_terminal,
                 pt.nombre_parada,
                 pt.modalidad_transporte,
                 pt.estado_disponibilidad,
                 pt.frecuencia_promedio_paso,
                 u.orden_parada
          FROM usa u
          INNER JOIN parada_transporte pt ON pt.id_parada_transporte = u.id_parada_transporte
          WHERE u.id_ruta_turistica = $1
          ORDER BY u.orden_parada ASC
        `,
        [idRuta],
      ),
      this.dataSource.query<
        {
          id_infraestructura_fisica: string | number;
          codigo_via: string;
          tipo_via: string;
          estado_via: string;
          condicion_terreno: string | null;
          desnivel: string | number | null;
          modos: string[] | null;
        }[]
      >(
        `
          SELECT inf.id_infraestructura_fisica,
                 inf.codigo_via,
                 inf.tipo_via,
                 inf.estado_via,
                 inf.condicion_terreno,
                 inf.desnivel,
                 COALESCE(
                   ARRAY_AGG(DISTINCT im.modo_permitido) FILTER (WHERE im.modo_permitido IS NOT NULL),
                   ARRAY[]::VARCHAR[]
                 ) AS modos
          FROM se_despliega sd
          INNER JOIN infraestructura_fisica inf ON inf.id_infraestructura_fisica = sd.id_infraestructura_fisica
          LEFT JOIN infraestructura_modo im ON im.id_infraestructura_fisica = inf.id_infraestructura_fisica
          WHERE sd.id_ruta_turistica = $1
          GROUP BY inf.id_infraestructura_fisica, inf.codigo_via, inf.tipo_via,
                   inf.estado_via, inf.condicion_terreno, inf.desnivel
          ORDER BY inf.codigo_via ASC
        `,
        [idRuta],
      ),
      this.dataSource.query<
        {
          id_guia: string | number;
          rtn: string;
          acreditacion: string;
          anios_trayectoria: string | number;
          tarifa_horaria: string | number;
        }[]
      >(
        `
          SELECT g.id_guia, g.rtn, g.acreditacion, g.anios_trayectoria, g.tarifa_horaria
          FROM sirve s
          INNER JOIN guia g ON g.id_guia = s.id_guia
          WHERE s.id_ruta_turistica = $1
          ORDER BY g.anios_trayectoria DESC, g.rtn ASC
        `,
        [idRuta],
      ),
      this.dataSource.query<
        {
          id_experiencia_turistica: string | number;
          titulo: string;
          precio_total: string | number;
          porcentaje_descuento: string | number;
          cupo_maximo_por_grupo: string | number;
          fecha_activacion: Date | string;
          fecha_vencimiento: Date | string;
          codigo_promocional: string | null;
          razon_social: string;
          rtn: string;
        }[]
      >(
        `
          SELECT et.id_experiencia_turistica,
                 et.titulo,
                 et.precio_total,
                 et.porcentaje_descuento,
                 et.cupo_maximo_por_grupo,
                 et.fecha_activacion,
                 et.fecha_vencimiento,
                 et.codigo_promocional,
                 c.razon_social,
                 g.rtn
          FROM experiencia_turistica et
          INNER JOIN comercio c ON c.id_comercio = et.id_comercio
          INNER JOIN guia g ON g.id_guia = et.id_guia
          WHERE et.id_ruta_turistica = $1
          ORDER BY et.fecha_activacion DESC
        `,
        [idRuta],
      ),
      this.dataSource.query<
        {
          id_reporte_ruta: string | number;
          numero_reporte: string | number;
          nivel_severidad: string;
          estado_operativo: string;
          narrativa_evento: string;
          afectado_tipo: 'hito' | 'via';
          afectado_nombre: string;
        }[]
      >(
        `
          SELECT rr.id_reporte_ruta,
                 rr.numero_reporte,
                 rr.nivel_severidad,
                 rr.estado_operativo,
                 rr.narrativa_evento,
                 CASE WHEN rr.id_hito IS NOT NULL THEN 'hito' ELSE 'via' END AS afectado_tipo,
                 COALESCE(h.nombre_hito, inf.codigo_via) AS afectado_nombre
          FROM reporte_ruta rr
          LEFT JOIN hito h ON h.id_hito = rr.id_hito
          LEFT JOIN infraestructura_fisica inf ON inf.id_infraestructura_fisica = rr.id_infraestructura_fisica
          WHERE rr.estado_operativo IN ('preliminar', 'activo')
            AND (
              rr.id_hito IN (SELECT id_hito FROM conforma WHERE id_ruta_turistica = $1)
              OR rr.id_infraestructura_fisica IN (SELECT id_infraestructura_fisica FROM se_despliega WHERE id_ruta_turistica = $1)
            )
          ORDER BY rr.fecha_deteccion DESC
        `,
        [idRuta],
      ),
      idVisitante > 0
        ? this.dataSource.query<{ completado: boolean }[]>(
            `
              SELECT completado
              FROM recorrido
              WHERE id_visitante = $1 AND id_ruta_turistica = $2
              LIMIT 1
            `,
            [idVisitante, idRuta],
          )
        : Promise.resolve([]),
    ]);

    const vias: ViaRutaItem[] = viasFilas.map((v) => ({
      id: Number(v.id_infraestructura_fisica),
      codigoVia: v.codigo_via,
      tipoVia: v.tipo_via,
      estadoVia: v.estado_via,
      condicionTerreno: v.condicion_terreno ?? null,
      desnivel: v.desnivel !== null ? Number(v.desnivel) : null,
      modosPermitidos: Array.isArray(v.modos) ? v.modos : [],
    }));

    const guias: GuiaRutaItem[] = guiasFilas.map((g) => ({
      id: Number(g.id_guia),
      rtn: g.rtn,
      acreditacion: g.acreditacion,
      aniosTrayectoria: Number(g.anios_trayectoria),
      tarifaHoraria: Number(g.tarifa_horaria),
    }));

    const experiencias: ExperienciaRutaItem[] = experienciasFilas.map((ex) => ({
      id: Number(ex.id_experiencia_turistica),
      titulo: ex.titulo,
      precioTotal: Number(ex.precio_total),
      porcentajeDescuento: Number(ex.porcentaje_descuento),
      cupoMaximoPorGrupo: Number(ex.cupo_maximo_por_grupo),
      fechaActivacion: new Date(ex.fecha_activacion).toISOString(),
      fechaVencimiento: new Date(ex.fecha_vencimiento).toISOString(),
      codigoPromocional: ex.codigo_promocional ?? null,
      comercioRazonSocial: ex.razon_social,
      guiaRtn: ex.rtn,
    }));

    const incidencias: IncidenciaActivaRuta[] = incidenciasFilas.map((inc) => ({
      id: Number(inc.id_reporte_ruta),
      numeroReporte: Number(inc.numero_reporte),
      nivelSeveridad: inc.nivel_severidad,
      estadoOperativo: inc.estado_operativo,
      narrativaEvento: inc.narrativa_evento,
      afectadoTipo: inc.afectado_tipo,
      afectadoNombre: inc.afectado_nombre,
    }));

    const pasosSinHora: Omit<PasoSecuenciaUnificada, 'horaEstimadaLlegada'>[] = [
      ...hitosFilas.map((h) => ({
        tipo: 'hito' as const,
        orden: Number(h.orden),
        idHito: Number(h.id_hito),
        nombreHito: h.nombre_hito,
        estadoOperativoHito: h.estado_operativo,
        parroquia: h.nombre_parroquia,
        municipio: h.nombre_municipio,
        estado: h.nombre_estado,
        categorias: Array.isArray(h.categorias) ? h.categorias : [],
        latitud: Number(h.latitud),
        longitud: Number(h.longitud),
        elevacionSobreNivelMar: Number(h.elevacion_sobre_nivel_mar),
        alturaDentroEstructura: Number(h.altura_dentro_estructura),
        selladoPorVisitante: idVisitante > 0 ? Boolean(h.sellado) : undefined,
      })),
      ...paradasFilas.map((p) => ({
        tipo: 'parada' as const,
        orden: Number(p.orden_parada),
        idParada: Number(p.id_parada_transporte),
        codigoTerminal: p.codigo_del_terminal,
        nombreParada: p.nombre_parada,
        modalidadTransporte: p.modalidad_transporte,
        estadoDisponibilidadParada: p.estado_disponibilidad,
        frecuenciaPromedioPaso:
          p.frecuencia_promedio_paso !== null ? Number(p.frecuencia_promedio_paso) : null,
      })),
    ].sort((a, b) => a.orden - b.orden);

    const etaResultado = this.calcularEta(
      resumen.duracion,
      consultaEta.horaSalida ?? resumen.horaInicio ?? '09:00',
      consultaEta.modoTransporte ?? resumen.preferenciaTransporte ?? 'a pie',
      pasosSinHora,
      vias,
      incidencias,
    );

    const cobertura: CoberturaRuta | null =
      idVisitante > 0
        ? {
            totalHitos: hitosFilas.length,
            hitosSellados: hitosFilas.filter((h) => h.sellado).length,
            porcentajeAvance:
              hitosFilas.length > 0
                ? Math.round(
                    (hitosFilas.filter((h) => h.sellado).length / hitosFilas.length) * 100,
                  )
                : 0,
            recorridoCompletado: Boolean(recorridoFilas[0]?.completado),
            hitosFaltantes: hitosFilas
              .filter((h) => !h.sellado)
              .map((h) => ({
                idHito: Number(h.id_hito),
                nombreHito: h.nombre_hito,
                orden: Number(h.orden),
              })),
          }
        : null;

    return {
      ...resumen,
      secuencia: etaResultado.secuenciaConHora,
      vias,
      guias,
      experiencias,
      incidencias,
      cobertura,
      eta: etaResultado.eta,
    };
  }

  async crearRuta(dto: CrearRutaDto, usuario: UsuarioSesion): Promise<RutaDetalle> {
    if (usuario.rol !== Rol.ADMINISTRADOR && usuario.rol !== Rol.VISITANTE) {
      throw new ForbiddenException('Solo administradores o visitantes pueden crear rutas.');
    }

    const idVisitanteCreador = usuario.rol === Rol.VISITANTE ? usuario.id : null;
    let idRutaCreada = 0;

    try {
      await this.dataSource.transaction(async (manager) => {
        await this.validarMunicipioHitosYVias(dto.idMunicipio, dto.idsHitos, dto.idsVias, manager);

        const filasRuta = await manager.query<{ id_ruta_turistica: string | number }[]>(
          `
            INSERT INTO ruta_turistica (
              id_municipio,
              nombre_recorrido,
              duracion,
              nivel_dificultad,
              recorridos_realizados,
              preferencia_transporte,
              hora_inicio,
              estado_ruta,
              id_visitante_creador
            )
            VALUES ($1, $2, $3, $4, 0, $5, $6, 'activa', $7)
            RETURNING id_ruta_turistica
          `,
          [
            dto.idMunicipio,
            dto.nombreRecorrido,
            dto.duracion,
            dto.nivelDificultad,
            dto.preferenciaTransporte ?? null,
            dto.horaInicio ?? null,
            idVisitanteCreador,
          ],
        );

        idRutaCreada = Number(filasRuta[0].id_ruta_turistica);

        for (let idx = 0; idx < dto.idsHitos.length; idx++) {
          await manager.query(
            `INSERT INTO conforma (id_ruta_turistica, id_hito, orden) VALUES ($1, $2, $3)`,
            [idRutaCreada, dto.idsHitos[idx], idx + 1],
          );
        }

        for (const idVia of dto.idsVias) {
          await manager.query(
            `INSERT INTO se_despliega (id_ruta_turistica, id_infraestructura_fisica) VALUES ($1, $2)`,
            [idRutaCreada, idVia],
          );
        }
      });
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          'Ya existe una ruta turística con ese nombre en el municipio seleccionado.',
        );
      }
      throw error;
    }

    return this.obtenerRutaDetalle(idRutaCreada, usuario);
  }

  async actualizarRuta(
    idRuta: number,
    dto: ActualizarRutaDto,
    usuario: UsuarioSesion,
  ): Promise<RutaDetalle> {
    try {
      await this.dataSource.transaction(async (manager) => {
        const rutaActual = await this.obtenerRutaYValidarPermiso(idRuta, usuario, manager);

        const idMunicipio = dto.idMunicipio ?? Number(rutaActual.id_municipio);
        await this.validarMunicipioHitosYVias(
          idMunicipio,
          dto.idsHitos ?? [],
          dto.idsVias ?? [],
          manager,
        );

        const sets: string[] = [];
        const params: unknown[] = [];

        if (dto.idMunicipio !== undefined) {
          params.push(dto.idMunicipio);
          sets.push(`id_municipio = $${params.length}`);
        }
        if (dto.nombreRecorrido !== undefined) {
          params.push(dto.nombreRecorrido);
          sets.push(`nombre_recorrido = $${params.length}`);
        }
        if (dto.duracion !== undefined) {
          params.push(dto.duracion);
          sets.push(`duracion = $${params.length}`);
        }
        if (dto.nivelDificultad !== undefined) {
          params.push(dto.nivelDificultad);
          sets.push(`nivel_dificultad = $${params.length}`);
        }
        if (dto.preferenciaTransporte !== undefined) {
          params.push(dto.preferenciaTransporte);
          sets.push(`preferencia_transporte = $${params.length}`);
        }
        if (dto.horaInicio !== undefined) {
          params.push(dto.horaInicio);
          sets.push(`hora_inicio = $${params.length}`);
        }

        if (sets.length > 0) {
          params.push(idRuta);
          await manager.query(
            `UPDATE ruta_turistica SET ${sets.join(', ')} WHERE id_ruta_turistica = $${params.length}`,
            params,
          );
        }

        if (dto.idsHitos !== undefined) {
          await this.reemplazarHitosPreservandoParadas(idRuta, dto.idsHitos, manager);
        }

        if (dto.idsVias !== undefined) {
          await manager.query(`DELETE FROM se_despliega WHERE id_ruta_turistica = $1`, [idRuta]);
          for (const idVia of dto.idsVias) {
            await manager.query(
              `INSERT INTO se_despliega (id_ruta_turistica, id_infraestructura_fisica) VALUES ($1, $2)`,
              [idRuta, idVia],
            );
          }
        }
      });
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          'Ya existe una ruta turística con ese nombre en el municipio seleccionado.',
        );
      }
      throw error;
    }

    return this.obtenerRutaDetalle(idRuta, usuario);
  }

  async cambiarEstadoRuta(
    idRuta: number,
    dto: CambiarEstadoRutaDto,
    usuario: UsuarioSesion,
  ): Promise<RutaDetalle> {
    await this.dataSource.transaction(async (manager) => {
      await this.obtenerRutaYValidarPermiso(idRuta, usuario, manager);
      await manager.query(`UPDATE ruta_turistica SET estado_ruta = $1 WHERE id_ruta_turistica = $2`, [
        dto.estadoRuta,
        idRuta,
      ]);
    });

    return this.obtenerRutaDetalle(idRuta, usuario);
  }

  async agregarFavorita(
    idRuta: number,
    usuario: UsuarioSesion,
  ): Promise<{ esFavorita: true; idRuta: number }> {
    await this.asegurarRutaExiste(idRuta);
    await this.dataSource.query(
      `
        INSERT INTO ruta_favorita (id_visitante, id_ruta_turistica)
        VALUES ($1, $2)
        ON CONFLICT (id_visitante, id_ruta_turistica) DO NOTHING
      `,
      [usuario.id, idRuta],
    );
    return { esFavorita: true, idRuta };
  }

  async quitarFavorita(
    idRuta: number,
    usuario: UsuarioSesion,
  ): Promise<{ esFavorita: false; idRuta: number }> {
    await this.asegurarRutaExiste(idRuta);
    await this.dataSource.query(
      `DELETE FROM ruta_favorita WHERE id_visitante = $1 AND id_ruta_turistica = $2`,
      [usuario.id, idRuta],
    );
    return { esFavorita: false, idRuta };
  }

  async listarRutasPorHito(idHito: number): Promise<RutaPorHitoItem[]> {
    const filas = await this.dataSource.query<
      {
        id_ruta_turistica: string | number;
        nombre_recorrido: string;
        orden: string | number;
        total_hitos: string | number;
        id_visitante_creador: string | number | null;
        nivel_dificultad: string;
        duracion: string | number;
        nombre_municipio: string;
        nombre_estado: string;
      }[]
    >(
      `
        SELECT rt.id_ruta_turistica,
               rt.nombre_recorrido,
               c.orden,
               (SELECT COUNT(*) FROM conforma c2 WHERE c2.id_ruta_turistica = rt.id_ruta_turistica) AS total_hitos,
               rt.id_visitante_creador,
               rt.nivel_dificultad,
               rt.duracion,
               m.nombre_municipio,
               e.nombre_estado
        FROM conforma c
        INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = c.id_ruta_turistica
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        WHERE c.id_hito = $1
          AND rt.estado_ruta = 'activa'
        ORDER BY rt.nombre_recorrido ASC
      `,
      [idHito],
    );

    return filas.map((f) => ({
      idRuta: Number(f.id_ruta_turistica),
      nombreRecorrido: f.nombre_recorrido,
      ordenHito: Number(f.orden),
      totalHitos: Number(f.total_hitos),
      esFija: f.id_visitante_creador === null,
      nivelDificultad: f.nivel_dificultad,
      duracion: Number(f.duracion),
      municipio: f.nombre_municipio,
      estado: f.nombre_estado,
    }));
  }

  async obtenerCatalogos(): Promise<CatalogosRutasRespuesta> {
    const [estados, municipios, categorias, hitos, vias] = await Promise.all([
      this.dataSource.query<{ id_estado: string | number; nombre_estado: string }[]>(
        `SELECT id_estado, nombre_estado FROM estado ORDER BY nombre_estado ASC`,
      ),
      this.dataSource.query<
        { id_municipio: string | number; id_estado: string | number; nombre_municipio: string }[]
      >(
        `SELECT id_municipio, id_estado, nombre_municipio FROM municipio ORDER BY nombre_municipio ASC`,
      ),
      this.dataSource.query<{ categoria: string }[]>(
        `SELECT DISTINCT categoria FROM hito_categoria ORDER BY categoria ASC`,
      ),
      this.dataSource.query<
        {
          id_hito: string | number;
          nombre_hito: string;
          id_municipio: string | number;
          nombre_municipio: string;
          nombre_estado: string;
          estado_operativo: string;
          categorias: string[] | null;
        }[]
      >(
        `
          SELECT h.id_hito,
                 h.nombre_hito,
                 m.id_municipio,
                 m.nombre_municipio,
                 e.nombre_estado,
                 h.estado_operativo,
                 COALESCE(
                   ARRAY_AGG(DISTINCT hc.categoria) FILTER (WHERE hc.categoria IS NOT NULL),
                   ARRAY[]::VARCHAR[]
                 ) AS categorias
          FROM hito h
          INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
          INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          LEFT JOIN hito_categoria hc ON hc.id_hito = h.id_hito
          WHERE h.estado_operativo <> 'cerrado permanentemente'
          GROUP BY h.id_hito, h.nombre_hito, m.id_municipio, m.nombre_municipio, e.nombre_estado, h.estado_operativo
          ORDER BY h.nombre_hito ASC
        `,
      ),
      this.dataSource.query<
        {
          id_infraestructura_fisica: string | number;
          codigo_via: string;
          tipo_via: string;
          estado_via: string;
          modos: string[] | null;
        }[]
      >(
        `
          SELECT inf.id_infraestructura_fisica,
                 inf.codigo_via,
                 inf.tipo_via,
                 inf.estado_via,
                 COALESCE(
                   ARRAY_AGG(DISTINCT im.modo_permitido) FILTER (WHERE im.modo_permitido IS NOT NULL),
                   ARRAY[]::VARCHAR[]
                 ) AS modos
          FROM infraestructura_fisica inf
          LEFT JOIN infraestructura_modo im ON im.id_infraestructura_fisica = inf.id_infraestructura_fisica
          GROUP BY inf.id_infraestructura_fisica, inf.codigo_via, inf.tipo_via, inf.estado_via
          ORDER BY inf.codigo_via ASC
        `,
      ),
    ]);

    return {
      estados: estados.map((e) => ({ id: Number(e.id_estado), nombre: e.nombre_estado })),
      municipios: municipios.map((m) => ({
        id: Number(m.id_municipio),
        idEstado: Number(m.id_estado),
        nombre: m.nombre_municipio,
      })),
      categorias: categorias.map((c) => c.categoria),
      hitos: hitos.map((h) => ({
        id: Number(h.id_hito),
        nombre: h.nombre_hito,
        idMunicipio: Number(h.id_municipio),
        municipio: h.nombre_municipio,
        estado: h.nombre_estado,
        estadoOperativo: h.estado_operativo,
        categorias: Array.isArray(h.categorias) ? h.categorias : [],
      })),
      vias: vias.map((v) => ({
        id: Number(v.id_infraestructura_fisica),
        codigoVia: v.codigo_via,
        tipoVia: v.tipo_via,
        estadoVia: v.estado_via,
        modosPermitidos: Array.isArray(v.modos) ? v.modos : [],
      })),
    };
  }

  // =========================================================================
  // UTILIDADES PRIVADAS
  // =========================================================================

  private async obtenerRutaYValidarPermiso(
    idRuta: number,
    usuario: UsuarioSesion,
    db: EjecutorSql,
  ): Promise<{ id_municipio: string | number; id_visitante_creador: string | number | null }> {
    const filas = await db.query<
      { id_municipio: string | number; id_visitante_creador: string | number | null }[]
    >(
      `SELECT id_municipio, id_visitante_creador FROM ruta_turistica WHERE id_ruta_turistica = $1 LIMIT 1`,
      [idRuta],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la ruta turística especificada.');
    }

    const creador =
      filas[0].id_visitante_creador !== null ? Number(filas[0].id_visitante_creador) : null;

    if (usuario.rol === Rol.ADMINISTRADOR) {
      return filas[0];
    }

    if (usuario.rol === Rol.VISITANTE && creador !== null && creador === usuario.id) {
      return filas[0];
    }

    throw new ForbiddenException(
      'No tienes permiso para modificar esta ruta (solo rutas dinámicas propias o administrador).',
    );
  }

  private async validarMunicipioHitosYVias(
    idMunicipio: number,
    idsHitos: number[],
    idsVias: number[],
    db: EjecutorSql,
  ): Promise<void> {
    const muni = await db.query<{ id_municipio: string | number }[]>(
      `SELECT id_municipio FROM municipio WHERE id_municipio = $1 LIMIT 1`,
      [idMunicipio],
    );
    if (muni.length === 0) {
      throw new BadRequestException('El municipio seleccionado no existe.');
    }

    if (idsHitos.length > 0) {
      const hitos = await db.query<{ id_hito: string | number; estado_operativo: string }[]>(
        `SELECT id_hito, estado_operativo FROM hito WHERE id_hito = ANY($1::numeric[])`,
        [idsHitos],
      );
      if (hitos.length !== idsHitos.length) {
        throw new BadRequestException('Uno o más hitos seleccionados no existen.');
      }
      const cerrados = hitos.filter((h) => h.estado_operativo === 'cerrado permanentemente');
      if (cerrados.length > 0) {
        throw new BadRequestException(
          'No se pueden incluir hitos en estado cerrado permanentemente dentro de la ruta.',
        );
      }
    }

    if (idsVias.length > 0) {
      const vias = await db.query<{ id_infraestructura_fisica: string | number }[]>(
        `SELECT id_infraestructura_fisica FROM infraestructura_fisica WHERE id_infraestructura_fisica = ANY($1::numeric[])`,
        [idsVias],
      );
      if (vias.length !== idsVias.length) {
        throw new BadRequestException('Una o más vías seleccionadas no existen.');
      }
    }
  }

  /**
   * Reemplaza los hitos en `conforma` garantizando la secuencia unificada `1..N`
   * junto con las paradas existentes en `usa` (`[RR-17]`, `[RR-19]`).
   */
  private async reemplazarHitosPreservandoParadas(
    idRuta: number,
    idsHitos: number[],
    manager: EntityManager,
  ): Promise<void> {
    await manager.query(`DELETE FROM conforma WHERE id_ruta_turistica = $1`, [idRuta]);

    const paradasExistentes = await manager.query<
      { id_usa: string | number; orden_parada: string | number }[]
    >(
      `SELECT id_usa, orden_parada FROM usa WHERE id_ruta_turistica = $1 ORDER BY orden_parada ASC`,
      [idRuta],
    );

    const totalElementos = idsHitos.length + paradasExistentes.length;
    const posicionesParadas = new Set(paradasExistentes.map((p) => Number(p.orden_parada)));
    const hayFueraDeRango = paradasExistentes.some((p) => Number(p.orden_parada) > totalElementos);

    let slotsLibres: number[] = [];

    if (hayFueraDeRango) {
      // Compactar temporalmente usa a 1..P en orden y colocar hitos en (P+1)..(P+H)
      for (let i = 0; i < paradasExistentes.length; i++) {
        await manager.query(`UPDATE usa SET orden_parada = $1 WHERE id_usa = $2`, [
          10000 + i + 1,
          Number(paradasExistentes[i].id_usa),
        ]);
      }
      for (let i = 0; i < paradasExistentes.length; i++) {
        await manager.query(`UPDATE usa SET orden_parada = $1 WHERE id_usa = $2`, [
          i + 1,
          Number(paradasExistentes[i].id_usa),
        ]);
      }
      for (let pos = paradasExistentes.length + 1; pos <= totalElementos; pos++) {
        slotsLibres.push(pos);
      }
    } else {
      for (let pos = 1; pos <= totalElementos; pos++) {
        if (!posicionesParadas.has(pos)) {
          slotsLibres.push(pos);
        }
      }
    }

    for (let idx = 0; idx < idsHitos.length; idx++) {
      await manager.query(
        `INSERT INTO conforma (id_ruta_turistica, id_hito, orden) VALUES ($1, $2, $3)`,
        [idRuta, idsHitos[idx], slotsLibres[idx]],
      );
    }
  }

  private calcularEta(
    duracionHoras: number,
    horaSalidaRaw: string,
    modoTransporte: string,
    pasos: Omit<PasoSecuenciaUnificada, 'horaEstimadaLlegada'>[],
    vias: ViaRutaItem[],
    incidencias: IncidenciaActivaRuta[],
  ): { secuenciaConHora: PasoSecuenciaUnificada[]; eta: CalculoEtaRuta } {
    const horaSalida = horaSalidaRaw.slice(0, 5);
    const [hhStr, mmStr] = horaSalida.split(':');
    const minutosInicio = Number(hhStr) * 60 + Number(mmStr);

    const factor = FACTOR_MODO_TRANSPORTE[modoTransporte] ?? 1.0;
    const duracionBaseMinutos = Math.round(duracionHoras * 60 * factor);

    const recargoParadasMinutos = pasos
      .filter((p) => p.tipo === 'parada' && p.estadoDisponibilidadParada === 'activa')
      .reduce((acc, p) => acc + Math.round((p.frecuenciaPromedioPaso ?? 15) / 2), 0);

    const viasParciales = vias.filter((v) => v.estadoVia === 'cierre parcial').length;
    const recargoViasMinutos = viasParciales * 15;

    const duracionEstimadaMinutos =
      duracionBaseMinutos + recargoParadasMinutos + recargoViasMinutos;

    const alertas: string[] = [];
    for (const via of vias) {
      if (via.estadoVia === 'cierre total') {
        alertas.push(`Vía ${via.codigoVia} (${via.tipoVia}) presenta cierre total.`);
      } else if (via.estadoVia === 'cierre parcial') {
        alertas.push(
          `Vía ${via.codigoVia} en cierre parcial (+15 min estimados de desvío).`,
        );
      }
    }
    for (const inc of incidencias) {
      alertas.push(
        `Incidencia #${inc.numeroReporte} (${inc.nivelSeveridad}) en ${inc.afectadoNombre}: ${inc.narrativaEvento}`,
      );
    }

    const totalPasos = Math.max(1, pasos.length);
    const secuenciaConHora: PasoSecuenciaUnificada[] = pasos.map((paso, idx) => {
      const fraccion = totalPasos === 1 ? 0 : idx / (totalPasos - 1);
      const minsPaso = minutosInicio + Math.round(duracionEstimadaMinutos * fraccion);
      return {
        ...paso,
        horaEstimadaLlegada: this.formatearMinutosAHora(minsPaso),
      };
    });

    return {
      secuenciaConHora,
      eta: {
        horaSalida,
        modoTransporte,
        duracionBaseMinutos,
        recargoParadasMinutos,
        recargoViasMinutos,
        duracionEstimadaMinutos,
        horaEstimadaFin: this.formatearMinutosAHora(minutosInicio + duracionEstimadaMinutos),
        alertas,
      },
    };
  }

  private formatearMinutosAHora(totalMinutos: number): string {
    const minsDia = ((totalMinutos % 1440) + 1440) % 1440;
    const h = String(Math.floor(minsDia / 60)).padStart(2, '0');
    const m = String(minsDia % 60).padStart(2, '0');
    return `${h}:${m}`;
  }

  private async asegurarRutaExiste(idRuta: number): Promise<void> {
    const filas = await this.dataSource.query<{ id_ruta_turistica: string | number }[]>(
      `SELECT id_ruta_turistica FROM ruta_turistica WHERE id_ruta_turistica = $1 LIMIT 1`,
      [idRuta],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la ruta turística especificada.');
    }
  }

  private mapearRutaResumen(f: FilaRuta): RutaResumen {
    const totalHitos = Number(f.total_hitos ?? 0);
    const hitosSellados = f.hitos_sellados !== null ? Number(f.hitos_sellados) : null;
    const porcentajeAvance =
      hitosSellados !== null && totalHitos > 0
        ? Math.round((hitosSellados / totalHitos) * 100)
        : hitosSellados !== null
          ? 0
          : null;

    return {
      id: Number(f.id_ruta_turistica),
      idMunicipio: Number(f.id_municipio),
      municipio: f.nombre_municipio,
      idEstado: Number(f.id_estado),
      estado: f.nombre_estado,
      nombreRecorrido: f.nombre_recorrido,
      duracion: Number(f.duracion),
      nivelDificultad: f.nivel_dificultad,
      recorridosRealizados: Number(f.recorridos_realizados ?? 0),
      preferenciaTransporte: f.preferencia_transporte ?? null,
      horaInicio: f.hora_inicio ?? null,
      estadoRuta: f.estado_ruta,
      esFija: f.id_visitante_creador === null,
      idVisitanteCreador:
        f.id_visitante_creador !== null ? Number(f.id_visitante_creador) : null,
      creadorNombre: f.creador_nombre ?? null,
      categorias: Array.isArray(f.categorias) ? f.categorias : [],
      totalHitos,
      totalParadas: Number(f.total_paradas ?? 0),
      esFavorita: Boolean(f.es_favorita),
      asignadaAlGuia: Boolean(f.asignada_guia),
      hitosSellados,
      porcentajeAvance,
    };
  }
}
