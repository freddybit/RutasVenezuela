import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { esCodigoPg } from '../../../common/utils/postgres-error.util.js';
import type {
  ActualizarHorarioDto,
  ConsultarHorariosDto,
  CrearHorarioDto,
  SortHorario,
} from '../dto/horario.dto.js';
import type {
  DiaSemana,
  HorarioResumen,
  MensajeEliminacion,
  ResultadoObtenerOCrearHorario,
} from '../models/territorio.model.js';

interface FilaHorario {
  id_horario: string | number;
  dia_semana: DiaSemana;
  hora_apertura: string;
  hora_cierre: string;
  usos_hitos: string | number;
  usos_comercios: string | number;
  usos_paradas: string | number;
}

interface FilaTotal {
  total: string | number;
}

type EjecutorSql = Pick<EntityManager, 'query'>;

const CASE_DIA_SEMANA = `
  CASE ho.dia_semana
    WHEN 'lunes' THEN 1
    WHEN 'martes' THEN 2
    WHEN 'miércoles' THEN 3
    WHEN 'jueves' THEN 4
    WHEN 'viernes' THEN 5
    WHEN 'sábado' THEN 6
    WHEN 'domingo' THEN 7
    ELSE 8
  END
`;

const CONSULTA_BASE_HORARIO = `
  SELECT ho.id_horario, ho.dia_semana, ho.hora_apertura::text, ho.hora_cierre::text,
         (SELECT COUNT(*) FROM cuenta_con cc WHERE cc.id_horario = ho.id_horario) AS usos_hitos,
         (SELECT COUNT(*) FROM disponible d WHERE d.id_horario = ho.id_horario) AS usos_comercios,
         (SELECT COUNT(*) FROM funciona f WHERE f.id_horario = ho.id_horario) AS usos_paradas
  FROM horario ho
`;

/**
 * Servicio del catálogo maestro de horarios (`TIME(0)`, `[RR-03]`).
 * Exportado para reutilización en Hitos (`cuenta_con`), Comercios (`disponible`) y Paradas (`funciona`).
 */
@Injectable()
export class HorariosService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async listarHorarios(consulta: ConsultarHorariosDto): Promise<ResultadoPaginado<HorarioResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortHorario = consulta.sortBy ?? 'diaSemana';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.diaSemana) {
      params.push(consulta.diaSemana);
      condiciones.push(`ho.dia_semana = $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(
        `(ho.dia_semana ILIKE $${idx} OR ho.hora_apertura::text ILIKE $${idx} OR ho.hora_cierre::text ILIKE $${idx})`,
      );
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM horario ho ${whereSql}`,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const ordenSql = this.construirOrdenSql(sortBy, order);
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaHorario[]>(
      `
        ${CONSULTA_BASE_HORARIO}
        ${whereSql}
        ORDER BY ${ordenSql}
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearHorario(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async obtenerHorario(id: number, ejecutor?: EjecutorSql): Promise<HorarioResumen> {
    const db = ejecutor ?? this.dataSource;
    const filas = await db.query<FilaHorario[]>(
      `
        ${CONSULTA_BASE_HORARIO}
        WHERE ho.id_horario = $1
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el horario especificado.');
    }

    return this.mapearHorario(filas[0]);
  }

  async crearHorario(dto: CrearHorarioDto): Promise<HorarioResumen> {
    this.validarRangoHoras(dto.horaApertura, dto.horaCierre);
    const aperturaSql = this.normalizarHoraSql(dto.horaApertura);
    const cierreSql = this.normalizarHoraSql(dto.horaCierre);

    try {
      const filas = await this.dataSource.query<{ id_horario: string | number }[]>(
        `
          INSERT INTO horario (dia_semana, hora_apertura, hora_cierre)
          VALUES ($1, $2::time(0), $3::time(0))
          RETURNING id_horario
        `,
        [dto.diaSemana, aperturaSql, cierreSql],
      );
      return this.obtenerHorario(Number(filas[0].id_horario));
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          'Ya existe un horario registrado para ese día de la semana y franja horaria.',
        );
      }
      throw error;
    }
  }

  /**
   * Busca un horario por `(diaSemana, horaApertura, horaCierre)` o lo crea de forma idempotente.
   * Puede recibir un `EntityManager` externo para ejecutarse dentro de otra transacción.
   */
  async obtenerOCrear(
    dto: CrearHorarioDto,
    manager?: EntityManager,
  ): Promise<ResultadoObtenerOCrearHorario> {
    this.validarRangoHoras(dto.horaApertura, dto.horaCierre);
    const db: EjecutorSql = manager ?? this.dataSource;
    const aperturaSql = this.normalizarHoraSql(dto.horaApertura);
    const cierreSql = this.normalizarHoraSql(dto.horaCierre);

    const existente = await this.buscarPorTerna(dto.diaSemana, aperturaSql, cierreSql, db);
    if (existente) {
      return { horario: existente, creado: false };
    }

    try {
      const filas = await db.query<{ id_horario: string | number }[]>(
        `
          INSERT INTO horario (dia_semana, hora_apertura, hora_cierre)
          VALUES ($1, $2::time(0), $3::time(0))
          RETURNING id_horario
        `,
        [dto.diaSemana, aperturaSql, cierreSql],
      );
      const horario = await this.obtenerHorario(Number(filas[0].id_horario), db);
      return { horario, creado: true };
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        const concurrente = await this.buscarPorTerna(dto.diaSemana, aperturaSql, cierreSql, db);
        if (concurrente) {
          return { horario: concurrente, creado: false };
        }
      }
      throw error;
    }
  }

  async actualizarHorario(id: number, dto: ActualizarHorarioDto): Promise<HorarioResumen> {
    const actual = await this.obtenerHorario(id);
    const nuevoDia = dto.diaSemana ?? actual.diaSemana;
    const nuevaApertura = dto.horaApertura ?? actual.horaApertura;
    const nuevoCierre = dto.horaCierre ?? actual.horaCierre;

    this.validarRangoHoras(nuevaApertura, nuevoCierre);

    try {
      await this.dataSource.query(
        `
          UPDATE horario
          SET dia_semana = $1,
              hora_apertura = $2::time(0),
              hora_cierre = $3::time(0)
          WHERE id_horario = $4
        `,
        [
          nuevoDia,
          this.normalizarHoraSql(nuevaApertura),
          this.normalizarHoraSql(nuevoCierre),
          id,
        ],
      );
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          'Ya existe un horario registrado para ese día de la semana y franja horaria.',
        );
      }
      throw error;
    }

    return this.obtenerHorario(id);
  }

  async eliminarHorario(id: number): Promise<MensajeEliminacion> {
    const actual = await this.obtenerHorario(id);

    if (actual.usos.total > 0) {
      throw new ConflictException(
        `No se puede eliminar el horario porque está en uso (${actual.usos.hitos} hitos, ${actual.usos.comercios} comercios, ${actual.usos.paradas} paradas).`,
      );
    }

    await this.dataSource.query(`DELETE FROM horario WHERE id_horario = $1`, [id]);
    return { mensaje: 'Horario eliminado correctamente.', id };
  }

  private async buscarPorTerna(
    diaSemana: DiaSemana,
    aperturaSql: string,
    cierreSql: string,
    db: EjecutorSql,
  ): Promise<HorarioResumen | null> {
    const filas = await db.query<FilaHorario[]>(
      `
        ${CONSULTA_BASE_HORARIO}
        WHERE ho.dia_semana = $1
          AND ho.hora_apertura = $2::time(0)
          AND ho.hora_cierre = $3::time(0)
        LIMIT 1
      `,
      [diaSemana, aperturaSql, cierreSql],
    );
    return filas.length > 0 ? this.mapearHorario(filas[0]) : null;
  }

  private validarRangoHoras(horaApertura: string, horaCierre: string): void {
    if (horaApertura >= horaCierre) {
      throw new BadRequestException(
        'RR-03: La hora de apertura debe ser estrictamente anterior a la hora de cierre.',
      );
    }
  }

  private normalizarHoraSql(hora: string): string {
    return `${hora.trim().slice(0, 5)}:00`;
  }

  private construirOrdenSql(sortBy: SortHorario, order: 'ASC' | 'DESC'): string {
    switch (sortBy) {
      case 'horaApertura':
        return `ho.hora_apertura ${order}, ${CASE_DIA_SEMANA} ASC, ho.id_horario ASC`;
      case 'horaCierre':
        return `ho.hora_cierre ${order}, ${CASE_DIA_SEMANA} ASC, ho.id_horario ASC`;
      case 'id':
        return `ho.id_horario ${order}`;
      case 'diaSemana':
      default:
        return `${CASE_DIA_SEMANA} ${order}, ho.hora_apertura ASC, ho.id_horario ASC`;
    }
  }

  private mapearHorario(fila: FilaHorario): HorarioResumen {
    const hitos = Number(fila.usos_hitos ?? 0);
    const comercios = Number(fila.usos_comercios ?? 0);
    const paradas = Number(fila.usos_paradas ?? 0);

    return {
      id: Number(fila.id_horario),
      diaSemana: fila.dia_semana,
      horaApertura: String(fila.hora_apertura).slice(0, 5),
      horaCierre: String(fila.hora_cierre).slice(0, 5),
      usos: {
        hitos,
        comercios,
        paradas,
        total: hitos + comercios + paradas,
      },
    };
  }
}
