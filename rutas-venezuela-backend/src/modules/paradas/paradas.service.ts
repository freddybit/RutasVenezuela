import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { paginar } from '../../common/dto/paginacion.dto.js';
import { esCodigoPg, obtenerConstraintPg } from '../../common/utils/postgres-error.util.js';
import { HorariosService } from '../territorio/services/horarios.service.js';
import { CambiosParadaDto, ConsultaParadasDto, type OrdenParada } from './paradas.dto.js';
import type { ParadaResumen, ParadaDetalle, CatalogoParadas } from './paradas.model.js';

const columnas = `p.id_parada_transporte::float8 AS id, p.codigo_del_terminal AS codigo,
 p.nombre_parada AS nombre, p.modalidad_transporte AS modalidad, p.estado_disponibilidad AS estado,
 p.nivel_adecuacion_discapacitados AS accesibilidad, p.tarifa_basica::float8 AS tarifa,
 v.id_infraestructura_fisica::float8 AS "viaId", v.codigo_via AS via`;
const desde =
  'FROM parada_transporte p JOIN infraestructura_fisica v USING (id_infraestructura_fisica)';
const ordenSql: Record<OrdenParada, string> = {
  codigo: 'p.codigo_del_terminal',
  nombre: 'p.nombre_parada',
  modalidad: 'p.modalidad_transporte',
  estado: 'p.estado_disponibilidad',
  via: 'v.codigo_via',
  accesibilidad: 'p.nivel_adecuacion_discapacitados',
  tarifa: 'p.tarifa_basica',
};

@Injectable()
export class ParadasService {
  constructor(
    @Inject(DataSource) private readonly db: DataSource,
    @Inject(HorariosService) private readonly horarios: HorariosService,
  ) {}

  async listar(q: ConsultaParadasDto) {
    const filtros = `WHERE ($1::text IS NULL OR p.codigo_del_terminal ILIKE '%' || $1 || '%' OR p.nombre_parada ILIKE '%' || $1 || '%')
      AND ($2::text IS NULL OR p.modalidad_transporte=$2)
      AND ($3::text IS NULL OR p.estado_disponibilidad=$3)
      AND ($4::numeric IS NULL OR p.id_infraestructura_fisica=$4)
      AND ($5::text IS NULL OR p.nivel_adecuacion_discapacitados ILIKE '%' || $5 || '%')
      AND ($6::text IS NULL OR EXISTS (SELECT 1 FROM equipamiento_urbano eq WHERE eq.id_parada_transporte=p.id_parada_transporte AND eq.tipo_equipamiento=$6))`;
    const params = [
      q.q || null,
      q.modalidad ?? null,
      q.estado ?? null,
      q.viaId ?? null,
      q.accesibilidad || null,
      q.equipamiento ?? null,
    ];
    const sortBy = q.sortBy ?? 'codigo';
    const [conteo] = await this.db.query<{ total: number }[]>(
      `SELECT count(*)::int AS total ${desde} ${filtros}`,
      params,
    );
    const filas = await this.db.query<ParadaResumen[]>(
      `SELECT ${columnas} ${desde} ${filtros}
      ORDER BY ${ordenSql[sortBy]} ${q.order === 'DESC' ? 'DESC' : 'ASC'} NULLS LAST, p.id_parada_transporte
      LIMIT $7 OFFSET $8`,
      [...params, q.limit, (q.page - 1) * q.limit],
    );
    return paginar(filas, conteo.total, { ...q, sortBy });
  }

  async catalogo(): Promise<CatalogoParadas> {
    const [vias, horarios] = await Promise.all([
      this.db.query<CatalogoParadas['vias']>(
        `SELECT id_infraestructura_fisica::float8 AS id,codigo_via AS codigo,estado_via AS estado FROM infraestructura_fisica ORDER BY codigo_via`,
      ),
      this.db.query<
        CatalogoParadas['horarios']
      >(`SELECT id_horario::float8 AS id,dia_semana AS dia,hora_apertura::text AS apertura,hora_cierre::text AS cierre FROM horario
      ORDER BY array_position(ARRAY['lunes','martes','miércoles','jueves','viernes','sábado','domingo'],dia_semana::text), hora_apertura,hora_cierre`),
    ]);
    return { vias, horarios };
  }

  async detalle(id: number, manager = this.db.manager, bloquear = false) {
    const [fila] = await manager.query<ParadaDetalle[]>(
      `SELECT ${columnas},
      p.frecuencia_promedio_paso::float8 AS frecuencia,p.capacidad_max_zona_espera::float8 AS capacidad,
      g.latitud::float8 AS latitud,g.longitud::float8 AS longitud,g.elevacion_sobre_nivel_mar::float8 AS elevacion,
      g.altura_dentro_estructura::float8 AS altura,
      ARRAY(SELECT e.tipo_equipamiento FROM equipamiento_urbano e WHERE e.id_parada_transporte=p.id_parada_transporte ORDER BY e.tipo_equipamiento) AS equipamiento,
      ARRAY(SELECT f.id_horario::float8 FROM funciona f WHERE f.id_parada_transporte=p.id_parada_transporte ORDER BY f.id_horario) AS horarios,
      COALESCE((SELECT json_agg(json_build_object('nombre',r.nombre_recorrido,'orden',u.orden_parada) ORDER BY r.nombre_recorrido,r.id_ruta_turistica)
        FROM usa u JOIN ruta_turistica r USING(id_ruta_turistica) WHERE u.id_parada_transporte=p.id_parada_transporte),'[]') AS rutas,
      ARRAY(SELECT h.nombre_hito FROM cercana c JOIN hito h USING(id_hito) WHERE c.id_parada_transporte=p.id_parada_transporte ORDER BY h.nombre_hito) AS hitos
      ${desde} JOIN ubicacion_geografica g ON g.id_ubicacion_geografica=p.id_ubicacion_geografica
      WHERE p.id_parada_transporte=$1 ${bloquear ? 'FOR UPDATE OF p' : ''}`,
      [id],
    );
    if (!fila) throw new NotFoundException('La parada ya no existe.');
    return fila;
  }

  async guardar(dto: CambiosParadaDto, id?: number) {
    try {
      return await this.db.transaction(async (manager) => {
        // El cierre toma primero la vía y luego actualiza las paradas. Usar el mismo orden evita un bloqueo mutuo.
        const [via] = await manager.query<{ id: number; estado: string }[]>(
          `SELECT id_infraestructura_fisica::float8 AS id,estado_via AS estado FROM infraestructura_fisica
          WHERE id_infraestructura_fisica=COALESCE($1::numeric,(SELECT id_infraestructura_fisica FROM parada_transporte WHERE id_parada_transporte=$2)) FOR SHARE`,
          [dto.viaId ?? null, id ?? null],
        );
        if (!via && id !== undefined && dto.viaId === undefined)
          throw new NotFoundException('La parada ya no existe.');
        if (!via) throw new BadRequestException('Selecciona una vía física existente.');
        const actual = id === undefined ? undefined : await this.detalle(id, manager, true);
        if (actual && dto.viaId === undefined && actual.viaId !== via.id)
          throw new ConflictException(
            'La vía asociada cambió. Actualiza la ficha antes de guardar.',
          );
        const estado = dto.estado ?? actual?.estado ?? 'activa';
        if (via.estado === 'cierre total' && (actual?.viaId !== via.id || estado === 'activa'))
          throw new ConflictException(
            'La vía tiene cierre total. Selecciona una vía habilitada para asociar o activar la parada.',
          );

        const codigo = dto.codigo ?? actual?.codigo;
        const nombre = dto.nombre ?? actual?.nombre;
        const modalidad = dto.modalidad ?? actual?.modalidad;
        if (!codigo || !nombre || !modalidad)
          throw new BadRequestException('Indica código, nombre y modalidad de la parada.');
        if (!actual && !dto.horarios?.length)
          throw new BadRequestException('Selecciona al menos un horario oficial.');
        const ubicacion = await this.ubicacion(manager, dto, actual);
        const valores = [
          codigo,
          nombre,
          modalidad,
          estado,
          dto.tarifa === undefined ? (actual?.tarifa ?? null) : dto.tarifa,
          dto.accesibilidad === undefined
            ? (actual?.accesibilidad ?? null)
            : dto.accesibilidad || null,
          dto.frecuencia === undefined ? (actual?.frecuencia ?? null) : dto.frecuencia,
          dto.capacidad === undefined ? (actual?.capacidad ?? null) : dto.capacidad,
          ubicacion,
          via.id,
        ];
        let clave = id;
        if (clave === undefined) {
          const [nuevo] = await manager.query<{ id: number }[]>(
            `INSERT INTO parada_transporte(codigo_del_terminal,nombre_parada,modalidad_transporte,estado_disponibilidad,tarifa_basica,nivel_adecuacion_discapacitados,frecuencia_promedio_paso,capacidad_max_zona_espera,id_ubicacion_geografica,id_infraestructura_fisica)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id_parada_transporte::float8 AS id`,
            valores,
          );
          clave = nuevo.id;
        } else {
          await manager.query(
            `UPDATE parada_transporte SET codigo_del_terminal=$1,nombre_parada=$2,modalidad_transporte=$3,estado_disponibilidad=$4,tarifa_basica=$5,nivel_adecuacion_discapacitados=$6,frecuencia_promedio_paso=$7,capacidad_max_zona_espera=$8,id_ubicacion_geografica=$9,id_infraestructura_fisica=$10 WHERE id_parada_transporte=$11`,
            [...valores, clave],
          );
        }
        if (dto.horarios !== undefined) await this.guardarHorarios(manager, clave, dto.horarios);
        if (dto.equipamiento !== undefined)
          await this.guardarEquipamiento(manager, clave, dto.equipamiento);
        return this.detalle(clave, manager);
      });
    } catch (error) {
      if (obtenerConstraintPg(error) === 'uq_parada_transporte_clave')
        throw new ConflictException('Ya existe una parada con ese código oficial.');
      throw error;
    }
  }

  private async ubicacion(manager: EntityManager, dto: CambiosParadaDto, actual?: ParadaDetalle) {
    const valores = [
      dto.latitud ?? actual?.latitud,
      dto.longitud ?? actual?.longitud,
      dto.elevacion ?? actual?.elevacion,
      dto.altura ?? actual?.altura,
    ];
    if (valores.some((v) => v === undefined))
      throw new BadRequestException('Indica latitud, longitud, elevación y altura de la parada.');
    const buscar = async () =>
      manager.query<{ id: number }[]>(
        `SELECT id_ubicacion_geografica::float8 AS id FROM ubicacion_geografica WHERE (latitud,longitud,elevacion_sobre_nivel_mar,altura_dentro_estructura)=($1,$2,$3,$4) FOR KEY SHARE`,
        valores,
      );
    const [existente] = await buscar();
    if (existente) return existente.id;
    const [nueva] = await manager.query<{ id: number }[]>(
      `INSERT INTO ubicacion_geografica(latitud,longitud,elevacion_sobre_nivel_mar,altura_dentro_estructura)
      VALUES($1,$2,$3,$4) ON CONFLICT ON CONSTRAINT uq_ubicacion_geografica_clave DO NOTHING RETURNING id_ubicacion_geografica::float8 AS id`,
      valores,
    );
    if (nueva) return nueva.id;
    const [concurrente] = await buscar();
    if (!concurrente)
      throw new ConflictException(
        'La ubicación cambió mientras se guardaba la parada. Intenta de nuevo.',
      );
    return concurrente.id;
  }

  private async guardarHorarios(manager: EntityManager, id: number, horarios: number[]) {
    for (const horario of horarios) await this.horarios.obtenerHorario(horario, manager);
    await manager.query(
      `INSERT INTO funciona(id_parada_transporte,id_horario) SELECT $1, unnest($2::numeric[]) ON CONFLICT(id_parada_transporte,id_horario) DO NOTHING`,
      [id, horarios],
    );
    await manager.query(
      `DELETE FROM funciona WHERE id_parada_transporte=$1 AND NOT(id_horario=ANY($2::numeric[]))`,
      [id, horarios],
    );
  }

  private async guardarEquipamiento(manager: EntityManager, id: number, equipamiento: string[]) {
    await manager.query(
      `INSERT INTO equipamiento_urbano(id_parada_transporte,tipo_equipamiento) SELECT $1,unnest($2::text[]) ON CONFLICT(id_parada_transporte,tipo_equipamiento) DO NOTHING`,
      [id, equipamiento],
    );
    await manager.query(
      `DELETE FROM equipamiento_urbano WHERE id_parada_transporte=$1 AND NOT(tipo_equipamiento=ANY($2::text[]))`,
      [id, equipamiento],
    );
  }

  async eliminar(id: number) {
    try {
      const [, total] = await this.db.query(
        'DELETE FROM parada_transporte WHERE id_parada_transporte=$1',
        [id],
      );
      if (!total) throw new NotFoundException('La parada ya no existe.');
      return { mensaje: 'Parada eliminada.' };
    } catch (error) {
      if (esCodigoPg(error, '23503'))
        throw new ConflictException(
          'La parada tiene referencias de rutas o hitos. Revisa sus vínculos antes de eliminarla.',
        );
      throw error;
    }
  }
}
