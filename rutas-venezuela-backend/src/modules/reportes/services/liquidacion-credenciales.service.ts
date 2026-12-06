import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type { ConsultarLiquidacionCredencialesDto } from '../dto/liquidacion-credenciales.dto.js';
import type { LiquidacionCredencialesRespuesta } from '../models/liquidacion-credenciales.model.js';

type DatosLiquidacion = Pick<LiquidacionCredencialesRespuesta, 'meses' | 'totalPeriodo'> & {
  cantidadServicios: number;
};

const CONSULTA_LIQUIDACION = `
  WITH validador AS (
    SELECT id_perfil FROM guia WHERE $1::text = 'guia' AND id_guia = $2::numeric
    UNION ALL
    SELECT id_perfil FROM comercio WHERE $1::text = 'comercio' AND id_comercio = $2::numeric
  ), detalle AS (
    SELECT to_char(c.fecha_credencial, 'YYYY-MM') AS mes,
           c.codigo_credencial, c.fecha_credencial::date AS fecha, c.hora_credencial,
           c.monto_abonado, c.cantidad_beneficiarios,
           CASE WHEN c.id_hito IS NULL THEN 'experiencia' ELSE 'hito' END AS tipo,
           COALESCE(c.id_hito, c.id_experiencia_turistica) AS id_servicio,
           COALESCE(h.nombre_hito, e.titulo) AS nombre,
           CASE WHEN e.id_experiencia_turistica IS NOT NULL THEN jsonb_build_object(
             'titulo', e.titulo, 'fechaActivacion', e.fecha_activacion::date,
             'precioTotalBs', e.precio_total::text, 'porcentajeDescuento', e.porcentaje_descuento
           ) END AS experiencia
    FROM validador v
    JOIN credencial_digital c ON c.id_perfil_valida = v.id_perfil
    LEFT JOIN hito h ON h.id_hito = c.id_hito
    LEFT JOIN experiencia_turistica e ON e.id_experiencia_turistica = c.id_experiencia_turistica
    WHERE c.estado_pase = 'canjeado'
      AND ($3::date IS NULL OR c.fecha_credencial >= $3::date)
      AND ($4::date IS NULL OR c.fecha_credencial < $4::date + 1)
      AND ($5::numeric IS NULL OR c.id_hito = $5)
      AND ($6::numeric IS NULL OR c.id_experiencia_turistica = $6)
  ), por_servicio AS (
    SELECT mes, tipo, id_servicio, nombre, experiencia,
           COUNT(*) AS cantidad, SUM(cantidad_beneficiarios) AS beneficiarios,
           SUM(monto_abonado) AS monto,
           jsonb_agg(jsonb_build_object(
             'codigo', codigo_credencial, 'fechaProgramada', fecha, 'horaProgramada', hora_credencial,
             'beneficiarios', cantidad_beneficiarios, 'montoBs', monto_abonado::text
           ) ORDER BY fecha, hora_credencial, codigo_credencial) AS credenciales
    FROM detalle GROUP BY mes, tipo, id_servicio, nombre, experiencia
  ), por_mes AS (
    SELECT mes,
           jsonb_agg(jsonb_build_object(
             'tipo', tipo, 'id', id_servicio, 'nombre', nombre,
             'experiencia', experiencia, 'credenciales', credenciales
           ) ORDER BY nombre, tipo, id_servicio) AS servicios,
           jsonb_build_object('credenciales', SUM(cantidad), 'beneficiarios', SUM(beneficiarios),
                              'montoBs', SUM(monto)::text) AS subtotal
    FROM por_servicio GROUP BY mes
  )
  SELECT COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY mes) FROM por_mes m), '[]'::jsonb) AS meses,
         COUNT(DISTINCT (tipo, id_servicio))::int AS "cantidadServicios",
         jsonb_build_object(
           'credenciales', COUNT(*), 'beneficiarios', COALESCE(SUM(cantidad_beneficiarios), 0),
           'montoBs', COALESCE(SUM(monto_abonado), 0.00)::text
         ) AS "totalPeriodo"
  FROM detalle
`;

@Injectable()
export class LiquidacionCredencialesService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async consultar(
    consulta: ConsultarLiquidacionCredencialesDto,
    usuario: UsuarioSesion,
  ): Promise<LiquidacionCredencialesRespuesta> {
    const { inicio = null, fin = null, idHito = null, idExperiencia = null } = consulta;
    if (inicio && fin && inicio > fin) {
      throw new BadRequestException('La fecha inicial debe ser anterior o igual a la fecha final.');
    }
    if (idHito !== null && idExperiencia !== null) {
      throw new BadRequestException('Selecciona un solo hito o experiencia.');
    }
    const [datos] = await this.dataSource.query<DatosLiquidacion[]>(CONSULTA_LIQUIDACION, [
      usuario.rol,
      usuario.id,
      inicio,
      fin,
      idHito,
      idExperiencia,
    ]);
    return {
      codigoReporte: 'REP-09',
      generadoEn: new Date().toISOString(),
      generador: { rol: usuario.rol, idActor: usuario.id },
      filtros: { inicio, fin, idHito, idExperiencia },
      kpis: { ...datos.totalPeriodo, servicios: datos.cantidadServicios },
      meses: datos.meses,
      totalPeriodo: datos.totalPeriodo,
    };
  }
}
