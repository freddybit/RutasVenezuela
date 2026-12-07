import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type { ConsultarImpactoPatrimonialDto } from '../dto/impacto-patrimonial.dto.js';
import { FRANJAS, type ImpactoPatrimonialRespuesta } from '../models/impacto-patrimonial.model.js';

const CONSULTA_IMPACTO = `
  WITH visitas AS (
    SELECT e.id_estado, e.nombre_estado, m.id_municipio, m.nombre_municipio,
           h.id_hito, h.nombre_hito, p.nombre_parroquia,
           (EXTRACT(HOUR FROM s.hora_paso)::int / 2) * 2 AS franja
    FROM paso s
    JOIN hito h ON h.id_hito = s.id_hito
    JOIN parroquia p ON p.id_parroquia = h.id_parroquia
    JOIN municipio m ON m.id_municipio = p.id_municipio
    JOIN estado e ON e.id_estado = m.id_estado
    WHERE s.validado IS TRUE
      AND s.hora_paso >= TIME '06:00' AND s.hora_paso < TIME '22:00'
      AND ($1::date IS NULL OR s.fecha_paso >= $1::date)
      AND ($2::date IS NULL OR s.fecha_paso < $2::date + 1)
      AND ($3::numeric IS NULL OR e.id_estado = $3)
      AND ($4::numeric IS NULL OR m.id_municipio = $4)
      AND ($5::numeric IS NULL OR h.id_hito = $5)
  ), matriz AS (
    SELECT id_estado, nombre_estado, id_municipio, nombre_municipio,
           id_hito, nombre_hito, nombre_parroquia, COUNT(*) AS total,
           ARRAY[
             COUNT(*) FILTER (WHERE franja = 6), COUNT(*) FILTER (WHERE franja = 8),
             COUNT(*) FILTER (WHERE franja = 10), COUNT(*) FILTER (WHERE franja = 12),
             COUNT(*) FILTER (WHERE franja = 14), COUNT(*) FILTER (WHERE franja = 16),
             COUNT(*) FILTER (WHERE franja = 18), COUNT(*) FILTER (WHERE franja = 20)
           ] AS por_franja
    FROM visitas
    WHERE $6::int IS NULL OR franja = $6
    GROUP BY GROUPING SETS (
      (id_estado, nombre_estado, id_municipio, nombre_municipio,
       id_hito, nombre_hito, nombre_parroquia),
      (id_estado, nombre_estado, id_municipio, nombre_municipio),
      ()
    )
  ), hitos_por_municipio AS (
    SELECT id_municipio, jsonb_agg(jsonb_build_object(
             'idHito', id_hito, 'hito', nombre_hito, 'parroquia', nombre_parroquia,
             'porFranja', por_franja, 'total', total
           ) ORDER BY total DESC, nombre_hito, id_hito) AS hitos
    FROM matriz
    WHERE id_hito IS NOT NULL
    GROUP BY id_municipio
  )
  SELECT jsonb_build_object('porFranja', g.por_franja, 'total', g.total) AS "totalGeneral",
         COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
                    'idEstado', m.id_estado, 'estado', m.nombre_estado,
                    'idMunicipio', m.id_municipio, 'municipio', m.nombre_municipio,
                    'hitos', h.hitos, 'subtotal', jsonb_build_object('porFranja', m.por_franja, 'total', m.total)
                  ) ORDER BY m.nombre_estado, m.id_estado, m.nombre_municipio, m.id_municipio)
           FROM matriz m
           JOIN hitos_por_municipio h USING (id_municipio)
           WHERE m.id_hito IS NULL
         ), '[]'::jsonb) AS municipios
  FROM matriz g
  WHERE g.id_municipio IS NULL
`;

@Injectable()
export class ImpactoPatrimonialService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async consultar(
    consulta: ConsultarImpactoPatrimonialDto,
    usuario: UsuarioSesion,
  ): Promise<ImpactoPatrimonialRespuesta> {
    const {
      inicio = null,
      fin = null,
      idEstado = null,
      idMunicipio = null,
      idHito = null,
      franja = null,
    } = consulta;
    if (inicio && fin && inicio > fin)
      throw new BadRequestException('La fecha inicial debe ser anterior o igual a la fecha final.');
    const [datos] = await this.dataSource.query<
      Pick<ImpactoPatrimonialRespuesta, 'municipios' | 'totalGeneral'>[]
    >(CONSULTA_IMPACTO, [
      inicio,
      fin,
      idEstado,
      idMunicipio,
      idHito,
      franja ? Number(franja.slice(0, 2)) : null,
    ]);
    const { municipios, totalGeneral } = datos;
    const maximo = Math.max(...totalGeneral.porFranja);
    return {
      codigoReporte: 'REP-08',
      generadoEn: new Date().toISOString(),
      generador: { rol: usuario.rol, idActor: usuario.id },
      filtros: { inicio, fin, idEstado, idMunicipio, idHito, franja },
      franjas: FRANJAS,
      kpis: {
        visitas: totalGeneral.total,
        municipios: municipios.length,
        hitos: municipios.reduce((cantidad, m) => cantidad + m.hitos.length, 0),
        franjasPico: FRANJAS.filter(
          (_, index) => maximo > 0 && totalGeneral.porFranja[index] === maximo,
        ),
      },
      municipios,
      totalGeneral,
    };
  }
}
