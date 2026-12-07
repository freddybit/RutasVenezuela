import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { paginar } from '../../../common/dto/paginacion.dto.js';
import type { UsuarioSesion } from '../../../common/enums/rol.enum.js';
import { HitosService } from '../../hitos/services/hitos.service.js';
import type {
  ActualizarActividadDto,
  ConsultarActividadesDto,
  ConsultarTiposActividadDto,
  CrearActividadDto,
  SortActividad,
} from '../dto/actividad.dto.js';
import type {
  ActividadDetalle,
  ActividadResumen,
  EstadoActividad,
  EstadoCronograma,
  MensajeEliminacionActividad,
  RespuestaActividadesHito,
  TipoActividadConteo,
} from '../models/cronograma.model.js';
import {
  lanzarSiErrorPgCronograma,
  mapearHitoContexto,
  validarFechaCalendario,
  validarRangoFechasConsulta,
  verificarPermisoEscrituraHito,
} from './cronogramas.util.js';

interface FilaActividad {
  id_actividad: string | number;
  id_cronograma: string | number;
  nombre_actividad: string;
  fecha_act: string;
  tipo_act: string;
  hora_inicio: string;
  hora_fin: string;
  cupo_maximo: string | number | null;
  costo_entrada: string | number | null;
  estado_actividad: EstadoActividad;
  cronograma_nombre: string;
  cronograma_fecha_inicio: string;
  cronograma_fecha_fin: string;
  cronograma_estado: EstadoCronograma;
  id_hito: string | number;
  total_en_cronograma?: string | number;
}

interface FilaCronogramaBase {
  id_cronograma: string | number;
  id_hito: string | number;
  nombre_cronograma: string;
  fecha_inicio: string;
  fecha_fin: string;
  estado_cronograma: EstadoCronograma;
}

interface FilaTotal {
  total: string | number;
}

const ORDEN_ACTIVIDADES_SQL: Record<SortActividad, (order: string) => string> = {
  fecha: (order) => `a.fecha_act ${order}, a.hora_inicio ASC, a.id_actividad ASC`,
  horaInicio: (order) => `a.hora_inicio ${order}, a.fecha_act ASC, a.id_actividad ASC`,
  nombre: (order) => `a.nombre_actividad ${order}, a.fecha_act ASC, a.id_actividad ASC`,
  tipo: (order) => `a.tipo_act ${order}, a.fecha_act ASC, a.id_actividad ASC`,
  cupo: (order) => `a.cupo_maximo ${order} NULLS LAST, a.fecha_act ASC, a.id_actividad ASC`,
  costo: (order) => `a.costo_entrada ${order} NULLS LAST, a.fecha_act ASC, a.id_actividad ASC`,
  estado: (order) => `a.estado_actividad ${order}, a.fecha_act ASC, a.id_actividad ASC`,
  cronograma: (order) => `c.nombre_cronograma ${order}, a.fecha_act ASC, a.id_actividad ASC`,
  id: (order) => `a.id_actividad ${order}`,
};

/**
 * Servicio de consulta filtrada y CRUD de actividades culturales (`[REQ-04]`, `[REQ-32]`, `D-18`, `D-26`).
 */
@Injectable()
export class ActividadesService {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(HitosService) private readonly hitosService: HitosService,
  ) {}

  async listarPorHito(
    idHito: number,
    consulta: ConsultarActividadesDto,
    usuario: UsuarioSesion,
  ): Promise<RespuestaActividadesHito> {
    validarRangoFechasConsulta(consulta.desde, consulta.hasta);
    const hitoDetalle = await this.hitosService.obtenerHito(idHito, usuario);
    const hito = mapearHitoContexto(hitoDetalle);

    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 20;
    const sortBy: SortActividad = consulta.sortBy ?? 'fecha';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = ['c.id_hito = $1'];
    const params: unknown[] = [idHito];

    if (consulta.idCronograma !== undefined) {
      params.push(consulta.idCronograma);
      condiciones.push(`c.id_cronograma = $${params.length}`);
    }

    if (consulta.desde) {
      params.push(consulta.desde);
      condiciones.push(`CAST(a.fecha_act AS DATE) >= $${params.length}::date`);
    }

    if (consulta.hasta) {
      params.push(consulta.hasta);
      condiciones.push(`CAST(a.fecha_act AS DATE) <= $${params.length}::date`);
    }

    const tipoNormalizado = consulta.tipo ? consulta.tipo.trim().toLowerCase() : undefined;
    if (tipoNormalizado) {
      params.push(tipoNormalizado);
      condiciones.push(`LOWER(a.tipo_act) = $${params.length}`);
    }

    if (consulta.estado) {
      params.push(consulta.estado);
      condiciones.push(`a.estado_actividad = $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`(
        a.nombre_actividad ILIKE $${idx}
        OR a.tipo_act ILIKE $${idx}
        OR c.nombre_cronograma ILIKE $${idx}
      )`);
    }

    const whereSql = `WHERE ${condiciones.join(' AND ')}`;

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM actividad a
        JOIN cronograma c ON c.id_cronograma = a.id_cronograma
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const construirOrden = ORDEN_ACTIVIDADES_SQL[sortBy] ?? ORDEN_ACTIVIDADES_SQL.fecha;
    const orderBySql = construirOrden(order);
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaActividad[]>(
      `
        SELECT a.id_actividad,
               a.id_cronograma,
               a.nombre_actividad,
               TO_CHAR(a.fecha_act, 'YYYY-MM-DD') AS fecha_act,
               a.tipo_act,
               TO_CHAR(a.hora_inicio, 'HH24:MI') AS hora_inicio,
               TO_CHAR(a.hora_fin, 'HH24:MI') AS hora_fin,
               a.cupo_maximo,
               a.costo_entrada,
               a.estado_actividad,
               c.nombre_cronograma AS cronograma_nombre,
               TO_CHAR(c.fecha_inicio, 'YYYY-MM-DD') AS cronograma_fecha_inicio,
               TO_CHAR(c.fecha_fin, 'YYYY-MM-DD') AS cronograma_fecha_fin,
               c.estado_cronograma AS cronograma_estado,
               c.id_hito
        FROM actividad a
        JOIN cronograma c ON c.id_cronograma = a.id_cronograma
        ${whereSql}
        ORDER BY ${orderBySql}
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    const paginado = paginar(
      filas.map((fila) => this.mapearActividadResumen(fila)),
      total,
      { page, limit, sortBy, order },
    );

    return {
      hito,
      filtros: {
        idCronograma: consulta.idCronograma ?? null,
        q: consulta.q ?? null,
        desde: consulta.desde ?? null,
        hasta: consulta.hasta ?? null,
        tipo: tipoNormalizado ?? null,
        estado: consulta.estado ?? null,
      },
      data: paginado.data,
      meta: paginado.meta,
    };
  }

  async listarTipos(
    consulta: ConsultarTiposActividadDto,
  ): Promise<{ data: TipoActividadConteo[] }> {
    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.idHito !== undefined) {
      params.push(consulta.idHito);
      condiciones.push(`c.id_hito = $${params.length}`);
    }

    if (consulta.idCronograma !== undefined) {
      params.push(consulta.idCronograma);
      condiciones.push(`a.id_cronograma = $${params.length}`);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filas = await this.dataSource.query<
      { tipo: string; total_actividades: string | number }[]
    >(
      `
        SELECT LOWER(BTRIM(a.tipo_act)) AS tipo,
               COUNT(*) AS total_actividades
        FROM actividad a
        JOIN cronograma c ON c.id_cronograma = a.id_cronograma
        ${whereSql}
        GROUP BY LOWER(BTRIM(a.tipo_act))
        ORDER BY LOWER(BTRIM(a.tipo_act)) ASC
      `,
      params,
    );

    return {
      data: filas.map((fila) => ({
        tipo: fila.tipo,
        totalActividades: Number(fila.total_actividades ?? 0),
      })),
    };
  }

  async obtenerPorId(id: number, usuario: UsuarioSesion): Promise<ActividadDetalle> {
    const filas = await this.dataSource.query<FilaActividad[]>(
      `
        SELECT a.id_actividad,
               a.id_cronograma,
               a.nombre_actividad,
               TO_CHAR(a.fecha_act, 'YYYY-MM-DD') AS fecha_act,
               a.tipo_act,
               TO_CHAR(a.hora_inicio, 'HH24:MI') AS hora_inicio,
               TO_CHAR(a.hora_fin, 'HH24:MI') AS hora_fin,
               a.cupo_maximo,
               a.costo_entrada,
               a.estado_actividad,
               c.nombre_cronograma AS cronograma_nombre,
               TO_CHAR(c.fecha_inicio, 'YYYY-MM-DD') AS cronograma_fecha_inicio,
               TO_CHAR(c.fecha_fin, 'YYYY-MM-DD') AS cronograma_fecha_fin,
               c.estado_cronograma AS cronograma_estado,
               c.id_hito,
               (
                 SELECT COUNT(*)
                 FROM actividad a_count
                 WHERE a_count.id_cronograma = a.id_cronograma
               ) AS total_en_cronograma
        FROM actividad a
        JOIN cronograma c ON c.id_cronograma = a.id_cronograma
        WHERE a.id_actividad = $1
      `,
      [id],
    );

    const fila = filas[0];
    if (!fila) {
      throw new NotFoundException('No se encontró la actividad cultural especificada.');
    }

    const hitoDetalle = await this.hitosService.obtenerHito(Number(fila.id_hito), usuario);

    return {
      ...this.mapearActividadResumen(fila),
      hito: mapearHitoContexto(hitoDetalle),
      esUnicaEnCronograma: Number(fila.total_en_cronograma ?? 0) <= 1,
    };
  }

  async crear(
    idCronograma: number,
    dto: CrearActividadDto,
    usuario: UsuarioSesion,
  ): Promise<ActividadDetalle> {
    const cronograma = await this.obtenerCronogramaBase(idCronograma);
    const hitoDetalle = await this.hitosService.obtenerHito(Number(cronograma.id_hito), usuario);
    const hito = mapearHitoContexto(hitoDetalle);
    verificarPermisoEscrituraHito(hito, usuario);

    if (cronograma.estado_cronograma === 'Finalizado') {
      throw new UnprocessableEntityException(
        `RR-13: El cronograma "${cronograma.nombre_cronograma}" está Finalizado y no admite actividades nuevas.`,
      );
    }

    if (!hito.admiteActividades) {
      throw new UnprocessableEntityException(
        `RR-12: El hito está ${hito.estadoOperativo} y no admite actividades activas.`,
      );
    }

    const nombre = dto.nombre.trim();
    const tipo = dto.tipo.trim().toLowerCase();
    if (!nombre || !tipo) {
      throw new BadRequestException('El nombre y el tipo de la actividad son obligatorios.');
    }

    validarFechaCalendario(dto.fecha, 'fecha de la actividad');

    const fechaInicio = String(cronograma.fecha_inicio).slice(0, 10);
    const fechaFin = String(cronograma.fecha_fin).slice(0, 10);

    if (dto.fecha < fechaInicio || dto.fecha > fechaFin) {
      throw new UnprocessableEntityException(
        `RR-11: La fecha de la actividad (${dto.fecha}) debe estar entre ${fechaInicio} y ${fechaFin}.`,
      );
    }

    if (dto.horaInicio >= dto.horaFin) {
      throw new UnprocessableEntityException(
        'RR-10: La hora de inicio debe ser menor que la hora de fin.',
      );
    }

    const costoEntrada =
      dto.costoEntrada === undefined || dto.costoEntrada === null
        ? hito.libreAcceso
          ? 0
          : null
        : dto.costoEntrada;

    try {
      const filas = await this.dataSource.query<{ id_actividad: string | number }[]>(
        `
          INSERT INTO actividad (
            id_cronograma,
            nombre_actividad,
            fecha_act,
            tipo_act,
            hora_inicio,
            hora_fin,
            cupo_maximo,
            costo_entrada,
            estado_actividad
          )
          VALUES ($1, $2, $3::timestamp, $4, $5::time(0), $6::time(0), $7, $8, 'Activa')
          RETURNING id_actividad
        `,
        [
          idCronograma,
          nombre,
          `${dto.fecha} 00:00:00`,
          tipo,
          dto.horaInicio,
          dto.horaFin,
          dto.cupoMaximo ?? null,
          costoEntrada,
        ],
      );

      return this.obtenerPorId(Number(filas[0].id_actividad), usuario);
    } catch (error) {
      lanzarSiErrorPgCronograma(error);
      throw error;
    }
  }

  async actualizar(
    id: number,
    dto: ActualizarActividadDto,
    usuario: UsuarioSesion,
  ): Promise<ActividadDetalle> {
    const actual = await this.obtenerPorId(id, usuario);
    verificarPermisoEscrituraHito(actual.hito, usuario);

    const nombreFinal = dto.nombre !== undefined ? dto.nombre.trim() : actual.nombre;
    const tipoFinal = dto.tipo !== undefined ? dto.tipo.trim().toLowerCase() : actual.tipo;
    if (!nombreFinal || !tipoFinal) {
      throw new BadRequestException('El nombre y el tipo de la actividad no pueden estar vacíos.');
    }

    const fechaFinal = dto.fecha ?? actual.fecha;
    validarFechaCalendario(fechaFinal, 'fecha de la actividad');

    if (fechaFinal < actual.cronograma.fechaInicio || fechaFinal > actual.cronograma.fechaFin) {
      throw new UnprocessableEntityException(
        `RR-11: La fecha de la actividad (${fechaFinal}) debe estar entre ${actual.cronograma.fechaInicio} y ${actual.cronograma.fechaFin}.`,
      );
    }

    const horaInicioFinal = dto.horaInicio ?? actual.horaInicio;
    const horaFinFinal = dto.horaFin ?? actual.horaFin;
    if (horaInicioFinal >= horaFinFinal) {
      throw new UnprocessableEntityException(
        'RR-10: La hora de inicio debe ser menor que la hora de fin.',
      );
    }

    if (actual.estado === 'Activa') {
      if (actual.cronograma.estado === 'Finalizado') {
        throw new UnprocessableEntityException(
          `RR-13: El cronograma "${actual.cronograma.nombre}" está Finalizado y no admite actividades activas.`,
        );
      }
      if (!actual.hito.admiteActividades) {
        throw new UnprocessableEntityException(
          `RR-12: El hito está ${actual.hito.estadoOperativo} y no admite actividades activas.`,
        );
      }
    }

    const cupoFinal = dto.cupoMaximo !== undefined ? dto.cupoMaximo : actual.cupoMaximo;
    let costoFinal: number | null;
    if (dto.costoEntrada !== undefined) {
      costoFinal = dto.costoEntrada === null && actual.hito.libreAcceso ? 0 : dto.costoEntrada;
    } else {
      costoFinal = actual.costoEntrada;
    }

    try {
      await this.dataSource.query(
        `
          UPDATE actividad
             SET nombre_actividad = $1,
                 tipo_act = $2,
                 fecha_act = $3::timestamp,
                 hora_inicio = $4::time(0),
                 hora_fin = $5::time(0),
                 cupo_maximo = $6,
                 costo_entrada = $7
           WHERE id_actividad = $8
        `,
        [
          nombreFinal,
          tipoFinal,
          `${fechaFinal} 00:00:00`,
          horaInicioFinal,
          horaFinFinal,
          cupoFinal,
          costoFinal,
          id,
        ],
      );

      return this.obtenerPorId(id, usuario);
    } catch (error) {
      lanzarSiErrorPgCronograma(error);
      throw error;
    }
  }

  async cancelar(id: number, usuario: UsuarioSesion): Promise<ActividadDetalle> {
    const actual = await this.obtenerPorId(id, usuario);
    verificarPermisoEscrituraHito(actual.hito, usuario);

    if (actual.estado !== 'Activa') {
      throw new ConflictException('Solo se pueden cancelar actividades en estado Activa.');
    }

    await this.dataSource.query(
      `UPDATE actividad SET estado_actividad = 'Cancelada' WHERE id_actividad = $1`,
      [id],
    );

    return this.obtenerPorId(id, usuario);
  }

  async eliminar(id: number, usuario: UsuarioSesion): Promise<MensajeEliminacionActividad> {
    const actual = await this.obtenerPorId(id, usuario);
    verificarPermisoEscrituraHito(actual.hito, usuario);

    if (actual.esUnicaEnCronograma) {
      throw new ConflictException(
        'RR-08: Es la única actividad del cronograma; elimina el cronograma o agrega otra actividad antes.',
      );
    }

    try {
      await this.dataSource.query(`DELETE FROM actividad WHERE id_actividad = $1`, [id]);
    } catch (error) {
      lanzarSiErrorPgCronograma(error);
      throw error;
    }

    return {
      mensaje: 'Actividad eliminada definitivamente.',
      id,
      idCronograma: actual.idCronograma,
    };
  }

  private async obtenerCronogramaBase(idCronograma: number): Promise<FilaCronogramaBase> {
    const filas = await this.dataSource.query<FilaCronogramaBase[]>(
      `
        SELECT c.id_cronograma,
               c.id_hito,
               c.nombre_cronograma,
               TO_CHAR(c.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
               TO_CHAR(c.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
               c.estado_cronograma
        FROM cronograma c
        WHERE c.id_cronograma = $1
      `,
      [idCronograma],
    );

    const cronograma = filas[0];
    if (!cronograma) {
      throw new NotFoundException('No se encontró el cronograma especificado.');
    }
    return cronograma;
  }

  private mapearActividadResumen(fila: FilaActividad): ActividadResumen {
    return {
      id: Number(fila.id_actividad),
      idCronograma: Number(fila.id_cronograma),
      nombre: fila.nombre_actividad,
      fecha: String(fila.fecha_act).slice(0, 10),
      tipo: fila.tipo_act,
      horaInicio: String(fila.hora_inicio).slice(0, 5),
      horaFin: String(fila.hora_fin).slice(0, 5),
      cupoMaximo: fila.cupo_maximo === null ? null : Number(fila.cupo_maximo),
      costoEntrada: fila.costo_entrada === null ? null : Number(fila.costo_entrada),
      estado: fila.estado_actividad,
      cronograma: {
        id: Number(fila.id_cronograma),
        nombre: fila.cronograma_nombre,
        fechaInicio: String(fila.cronograma_fecha_inicio).slice(0, 10),
        fechaFin: String(fila.cronograma_fecha_fin).slice(0, 10),
        estado: fila.cronograma_estado,
      },
    };
  }
}
