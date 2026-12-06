import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type { ConsultarMonitoreoInfraestructuraDto } from '../dto/monitoreo-infraestructura.dto.js';
import type { MonitoreoInfraestructuraRespuesta } from '../models/monitoreo-infraestructura.model.js';

type DatosMonitoreo = Pick<MonitoreoInfraestructuraRespuesta, 'kpis' | 'grupos' | 'recurrencia'>;

// M-09. Ambas tablas y los indicadores se calculan sobre las mismas incidencias abiertas.
const CONSULTA_MONITOREO = `
  WITH detalle AS (
    SELECT r.numero_reporte, r.estado_operativo,
           r.fecha_deteccion::date AS deteccion, r.fecha_resolucion::date AS resolucion,
           r.fecha_prorroga::date AS prorroga,
           CURRENT_DATE - r.fecha_deteccion::date AS dias_activo,
           CASE r.nivel_severidad WHEN 'crítico' THEN 'critica' WHEN 'medio' THEN 'media'
                ELSE 'baja' END AS severidad,
           CASE WHEN r.id_hito IS NULL THEN 'via' ELSE 'hito' END AS tipo,
           COALESCE(r.id_hito, r.id_infraestructura_fisica) AS id,
           CASE WHEN r.id_hito IS NULL THEN concat_ws(' · ', v.codigo_via, v.tipo_via)
                ELSE concat_ws(' · ', h.nombre_hito, p.nombre_parroquia, m.nombre_municipio)
           END AS elemento
    FROM reporte_ruta r
    LEFT JOIN infraestructura_fisica v ON v.id_infraestructura_fisica = r.id_infraestructura_fisica
    LEFT JOIN hito h ON h.id_hito = r.id_hito
    LEFT JOIN parroquia p ON p.id_parroquia = h.id_parroquia
    LEFT JOIN municipio m ON m.id_municipio = p.id_municipio
    WHERE r.estado_operativo IN ('preliminar', 'activo')
      AND ($1::date IS NULL OR r.fecha_deteccion >= $1::date)
      AND ($2::date IS NULL OR r.fecha_deteccion < $2::date + 1)
      AND ($3::text IS NULL OR r.estado_operativo = $3)
      AND ($4::text IS NULL OR r.nivel_severidad = $4)
      AND ($5::numeric IS NULL OR r.id_hito IS NULL OR m.id_municipio = $5)
  ), por_elemento AS (
    SELECT severidad, tipo, id, elemento,
           jsonb_agg(jsonb_build_object(
             'numeroReporte', numero_reporte, 'estado', estado_operativo,
             'fechaDeteccion', deteccion, 'fechaEstimadaResolucion', resolucion,
             'diasActivo', dias_activo, 'fechaProrroga', prorroga
           ) ORDER BY dias_activo DESC, numero_reporte) AS reportes
    FROM detalle
    GROUP BY severidad, tipo, id, elemento
  ), por_severidad AS (
    SELECT severidad, jsonb_agg(jsonb_build_object(
             'tipo', tipo, 'id', id, 'elemento', elemento, 'reportes', reportes
           ) ORDER BY elemento, tipo, id) AS elementos
    FROM por_elemento
    GROUP BY severidad
  ), recurrencia AS (
    SELECT tipo, id, elemento,
           COUNT(*) FILTER (WHERE severidad = 'critica') AS critica,
           COUNT(*) FILTER (WHERE severidad = 'media') AS media,
           COUNT(*) FILTER (WHERE severidad = 'baja') AS baja,
           COUNT(*) AS total
    FROM detalle
    GROUP BY tipo, id, elemento
  )
  SELECT jsonb_build_object(
           'totalReportes', COALESCE(SUM(total), 0),
           'critica', COALESCE(SUM(critica), 0),
           'media', COALESCE(SUM(media), 0),
           'baja', COALESCE(SUM(baja), 0)
         ) AS kpis,
         COALESCE((SELECT jsonb_agg(to_jsonb(s) ORDER BY CASE s.severidad
                   WHEN 'critica' THEN 1 WHEN 'media' THEN 2 ELSE 3 END)
                   FROM por_severidad s), '[]'::jsonb) AS grupos,
         COALESCE(jsonb_agg(to_jsonb(rec) ORDER BY total DESC, elemento, tipo, id),
                  '[]'::jsonb) AS recurrencia
  FROM recurrencia rec
`;

const SEVERIDAD_BD = { critica: 'crítico', media: 'medio', baja: 'bajo' } as const;

@Injectable()
export class MonitoreoInfraestructuraService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async consultar(
    consulta: ConsultarMonitoreoInfraestructuraDto,
    usuario: UsuarioSesion,
  ): Promise<MonitoreoInfraestructuraRespuesta> {
    const {
      inicio = null,
      fin = null,
      estado = null,
      severidad = null,
      idMunicipio = null,
    } = consulta;
    if (inicio && fin && inicio > fin) {
      throw new BadRequestException('La fecha inicial debe ser anterior o igual a la fecha final.');
    }
    const [datos] = await this.dataSource.query<DatosMonitoreo[]>(CONSULTA_MONITOREO, [
      inicio,
      fin,
      estado,
      severidad ? SEVERIDAD_BD[severidad] : null,
      idMunicipio,
    ]);
    return {
      codigoReporte: 'REP-07',
      generadoEn: new Date().toISOString(),
      generador: { rol: usuario.rol, idActor: usuario.id },
      filtros: { inicio, fin, estado, severidad, idMunicipio },
      ...datos,
    };
  }
}
