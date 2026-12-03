import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { paginar } from '../../../common/dto/paginacion.dto.js';
import type { UsuarioSesion } from '../../../common/enums/rol.enum.js';
import { HitosService } from '../../hitos/services/hitos.service.js';
import type {
  ActualizarCronogramaDto,
  ConsultarCronogramasDto,
  CrearCronogramaDto,
  SortCronograma,
} from '../dto/cronograma.dto.js';
import type {
  ActividadSimple,
  CronogramaDetalle,
  CronogramaResumen,
  EstadoActividad,
  EstadoCronograma,
  MensajeEliminacionCronograma,
  RespuestaCronogramasHito,
} from '../models/cronograma.model.js';
import {
  lanzarSiErrorPgCronograma,
  mapearHitoContexto,
  validarFechaCalendario,
  validarRangoFechasConsulta,
  verificarPermisoEscrituraHito,
} from './cronogramas.util.js';

interface FilaCronograma {
  id_cronograma: string | number;
  id_hito: string | number;
  nombre_cronograma: string;
  fecha_inicio: string;
  fecha_fin: string;
  estado_cronograma: EstadoCronograma;
  total_actividades: string | number;
  activas: string | number;
  canceladas: string | number;
  finalizadas: string | number;
}

interface FilaActividadSimple {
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
}

interface FilaTotal {
  total: string | number;
}

type EjecutorSql = Pick<EntityManager, 'query'>;

const ORDEN_CRONOGRAMAS_SQL: Record<SortCronograma, string> = {
  fechaInicio: 'c.fecha_inicio',
  fechaFin: 'c.fecha_fin',
  nombre: 'c.nombre_cronograma',
  estado: 'c.estado_cronograma',
  actividades: 'total_actividades',
  id: 'c.id_cronograma',
};

/**
 * Servicio de gestión de cronogramas culturales por hito (`[REQ-04]`, `D-05`, `D-26`).
 */
@Injectable()
export class CronogramasService {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(HitosService) private readonly hitosService: HitosService,
  ) {}

  async listarPorHito(
    idHito: number,
    consulta: ConsultarCronogramasDto,
    usuario: UsuarioSesion,
  ): Promise<RespuestaCronogramasHito> {
    validarRangoFechasConsulta(consulta.desde, consulta.hasta);
    const hitoDetalle = await this.hitosService.obtenerHito(idHito, usuario);
    const hito = mapearHitoContexto(hitoDetalle);

    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortCronograma = consulta.sortBy ?? 'fechaInicio';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = ['c.id_hito = $1'];
    const params: unknown[] = [idHito];

    if (consulta.estado) {
      params.push(consulta.estado);
      condiciones.push(`c.estado_cronograma = $${params.length}`);
    }

    if (consulta.desde) {
      params.push(consulta.desde);
      condiciones.push(`CAST(c.fecha_fin AS DATE) >= $${params.length}::date`);
    }

    if (consulta.hasta) {
      params.push(consulta.hasta);
      condiciones.push(`CAST(c.fecha_inicio AS DATE) <= $${params.length}::date`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      condiciones.push(`c.nombre_cronograma ILIKE $${params.length}`);
    }

    const whereSql = `WHERE ${condiciones.join(' AND ')}`;

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM cronograma c ${whereSql}`,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_CRONOGRAMAS_SQL[sortBy] ?? ORDEN_CRONOGRAMAS_SQL.fechaInicio;
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaCronograma[]>(
      `
        SELECT c.id_cronograma,
               c.id_hito,
               c.nombre_cronograma,
               TO_CHAR(c.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
               TO_CHAR(c.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
               c.estado_cronograma,
               COUNT(a.id_actividad) AS total_actividades,
               COUNT(a.id_actividad) FILTER (WHERE a.estado_actividad = 'Activa') AS activas,
               COUNT(a.id_actividad) FILTER (WHERE a.estado_actividad = 'Cancelada') AS canceladas,
               COUNT(a.id_actividad) FILTER (WHERE a.estado_actividad = 'Finalizada') AS finalizadas
        FROM cronograma c
        LEFT JOIN actividad a ON a.id_cronograma = c.id_cronograma
        ${whereSql}
        GROUP BY c.id_cronograma, c.id_hito, c.nombre_cronograma, c.fecha_inicio, c.fecha_fin, c.estado_cronograma
        ORDER BY ${columnaOrden} ${order}, c.id_cronograma ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    const paginado = paginar(
      filas.map((fila) => this.mapearCronogramaResumen(fila)),
      total,
      { page, limit, sortBy, order },
    );

    return {
      hito,
      data: paginado.data,
      meta: paginado.meta,
    };
  }

  async obtenerPorId(
    id: number,
    usuario: UsuarioSesion,
    ejecutor?: EjecutorSql,
  ): Promise<CronogramaDetalle> {
    const db = ejecutor ?? this.dataSource;
    const filas = await db.query<FilaCronograma[]>(
      `
        SELECT c.id_cronograma,
               c.id_hito,
               c.nombre_cronograma,
               TO_CHAR(c.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
               TO_CHAR(c.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
               c.estado_cronograma,
               COUNT(a.id_actividad) AS total_actividades,
               COUNT(a.id_actividad) FILTER (WHERE a.estado_actividad = 'Activa') AS activas,
               COUNT(a.id_actividad) FILTER (WHERE a.estado_actividad = 'Cancelada') AS canceladas,
               COUNT(a.id_actividad) FILTER (WHERE a.estado_actividad = 'Finalizada') AS finalizadas
        FROM cronograma c
        LEFT JOIN actividad a ON a.id_cronograma = c.id_cronograma
        WHERE c.id_cronograma = $1
        GROUP BY c.id_cronograma, c.id_hito, c.nombre_cronograma, c.fecha_inicio, c.fecha_fin, c.estado_cronograma
      `,
      [id],
    );

    const fila = filas[0];
    if (!fila) {
      throw new NotFoundException('No se encontró el cronograma especificado.');
    }

    const hitoDetalle = await this.hitosService.obtenerHito(Number(fila.id_hito), usuario, db);
    const actividades = await this.obtenerActividadesCronograma(id, db);

    return {
      ...this.mapearCronogramaResumen(fila),
      hito: mapearHitoContexto(hitoDetalle),
      actividades,
    };
  }

  async crear(
    idHito: number,
    dto: CrearCronogramaDto,
    usuario: UsuarioSesion,
  ): Promise<CronogramaDetalle> {
    const hitoDetalle = await this.hitosService.obtenerHito(idHito, usuario);
    const hito = mapearHitoContexto(hitoDetalle);
    verificarPermisoEscrituraHito(hito, usuario);

    if (!hito.admiteActividades) {
      throw new UnprocessableEntityException(
        `RR-12: El hito está ${hito.estadoOperativo} y no admite cronogramas ni actividades activas.`,
      );
    }

    const nombre = dto.nombre.trim();
    if (!nombre) {
      throw new BadRequestException('El nombre del cronograma es obligatorio.');
    }

    validarFechaCalendario(dto.fechaInicio, 'fecha de inicio');
    validarFechaCalendario(dto.fechaFin, 'fecha de fin');

    if (dto.fechaInicio > dto.fechaFin) {
      throw new UnprocessableEntityException(
        'RR-09: La fecha de inicio no puede ser posterior a la fecha de fin.',
      );
    }

    if (!dto.actividades || dto.actividades.length === 0) {
      throw new UnprocessableEntityException(
        'RR-08: Todo cronograma debe incluir al menos una actividad.',
      );
    }

    const clavesInternas = new Set<string>();
    const actividadesNormalizadas = dto.actividades.map((act) => {
      const nombreAct = act.nombre.trim();
      const tipoAct = act.tipo.trim().toLowerCase();
      if (!nombreAct || !tipoAct) {
        throw new BadRequestException('Cada actividad debe incluir nombre y tipo válidos.');
      }

      validarFechaCalendario(act.fecha, `fecha de la actividad "${nombreAct}"`);

      if (act.fecha < dto.fechaInicio || act.fecha > dto.fechaFin) {
        throw new UnprocessableEntityException(
          `RR-11: La fecha de la actividad "${nombreAct}" (${act.fecha}) debe estar entre ${dto.fechaInicio} y ${dto.fechaFin}.`,
        );
      }

      if (act.horaInicio >= act.horaFin) {
        throw new UnprocessableEntityException(
          `RR-10: En "${nombreAct}", la hora de inicio (${act.horaInicio}) debe ser menor que la hora de fin (${act.horaFin}).`,
        );
      }

      const clave = `${nombreAct.toLowerCase()}|${act.fecha}`;
      if (clavesInternas.has(clave)) {
        throw new ConflictException(
          `La actividad "${nombreAct}" está duplicada para la fecha ${act.fecha} dentro del mismo cronograma.`,
        );
      }
      clavesInternas.add(clave);

      const costo =
        act.costoEntrada === undefined || act.costoEntrada === null
          ? hito.libreAcceso
            ? 0
            : null
          : act.costoEntrada;

      return {
        nombre: nombreAct,
        tipo: tipoAct,
        fechaSql: `${act.fecha} 00:00:00`,
        horaInicio: act.horaInicio,
        horaFin: act.horaFin,
        cupoMaximo: act.cupoMaximo ?? null,
        costoEntrada: costo,
      };
    });

    try {
      const idCronograma = await this.dataSource.transaction(async (manager) => {
        const filasCronograma = await manager.query<{ id_cronograma: string | number }[]>(
          `
            INSERT INTO cronograma (
              id_hito,
              nombre_cronograma,
              fecha_inicio,
              fecha_fin,
              estado_cronograma
            )
            VALUES ($1, $2, $3::timestamp, $4::timestamp, 'Activo')
            RETURNING id_cronograma
          `,
          [idHito, nombre, `${dto.fechaInicio} 00:00:00`, `${dto.fechaFin} 23:59:59`],
        );

        const nuevoId = Number(filasCronograma[0].id_cronograma);

        for (const act of actividadesNormalizadas) {
          await manager.query(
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
            `,
            [
              nuevoId,
              act.nombre,
              act.fechaSql,
              act.tipo,
              act.horaInicio,
              act.horaFin,
              act.cupoMaximo,
              act.costoEntrada,
            ],
          );
        }

        return nuevoId;
      });

      return this.obtenerPorId(idCronograma, usuario);
    } catch (error) {
      lanzarSiErrorPgCronograma(error);
      throw error;
    }
  }

  async actualizar(
    id: number,
    dto: ActualizarCronogramaDto,
    usuario: UsuarioSesion,
  ): Promise<CronogramaDetalle> {
    const actual = await this.obtenerPorId(id, usuario);
    verificarPermisoEscrituraHito(actual.hito, usuario);

    const cambiaFechaInicio =
      dto.fechaInicio !== undefined && dto.fechaInicio !== actual.fechaInicio;
    const cambiaFechaFin = dto.fechaFin !== undefined && dto.fechaFin !== actual.fechaFin;

    if (actual.estado === 'Finalizado' && (cambiaFechaInicio || cambiaFechaFin)) {
      throw new UnprocessableEntityException(
        'RR-13: Un cronograma finalizado no se puede reprogramar; registra uno nuevo.',
      );
    }

    const nombreFinal = dto.nombre !== undefined ? dto.nombre.trim() : actual.nombre;
    if (!nombreFinal) {
      throw new BadRequestException('El nombre del cronograma no puede estar vacío.');
    }

    const fechaInicioFinal = dto.fechaInicio ?? actual.fechaInicio;
    const fechaFinFinal = dto.fechaFin ?? actual.fechaFin;

    validarFechaCalendario(fechaInicioFinal, 'fecha de inicio');
    validarFechaCalendario(fechaFinFinal, 'fecha de fin');

    if (fechaInicioFinal > fechaFinFinal) {
      throw new UnprocessableEntityException(
        'RR-09: La fecha de inicio no puede ser posterior a la fecha de fin.',
      );
    }

    if (cambiaFechaInicio || cambiaFechaFin) {
      const fuera = actual.actividades.filter(
        (act) => act.fecha < fechaInicioFinal || act.fecha > fechaFinFinal,
      );
      if (fuera.length > 0) {
        const resumenFuera = fuera
          .slice(0, 5)
          .map((act) => `${act.nombre} (${act.fecha})`)
          .join(', ');
        throw new UnprocessableEntityException(
          `RR-11: Estas actividades quedarían fuera del periodo (${fechaInicioFinal} a ${fechaFinFinal}): ${resumenFuera}.`,
        );
      }
    }

    try {
      await this.dataSource.query(
        `
          UPDATE cronograma
             SET nombre_cronograma = $1,
                 fecha_inicio = $2::timestamp,
                 fecha_fin = $3::timestamp
           WHERE id_cronograma = $4
        `,
        [
          nombreFinal,
          `${fechaInicioFinal} 00:00:00`,
          `${fechaFinFinal} 23:59:59`,
          id,
        ],
      );

      return this.obtenerPorId(id, usuario);
    } catch (error) {
      lanzarSiErrorPgCronograma(error);
      throw error;
    }
  }

  async eliminar(id: number, usuario: UsuarioSesion): Promise<MensajeEliminacionCronograma> {
    const actual = await this.obtenerPorId(id, usuario);
    verificarPermisoEscrituraHito(actual.hito, usuario);

    await this.dataSource.query(`DELETE FROM cronograma WHERE id_cronograma = $1`, [id]);

    return {
      mensaje: 'Cronograma eliminado definitivamente junto con sus actividades.',
      id,
      actividadesEliminadas: actual.conteoActividades.total,
    };
  }

  private async obtenerActividadesCronograma(
    idCronograma: number,
    db: EjecutorSql,
  ): Promise<ActividadSimple[]> {
    const filas = await db.query<FilaActividadSimple[]>(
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
               a.estado_actividad
        FROM actividad a
        WHERE a.id_cronograma = $1
        ORDER BY a.fecha_act ASC, a.hora_inicio ASC, a.id_actividad ASC
      `,
      [idCronograma],
    );

    return filas.map((fila) => ({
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
    }));
  }

  private mapearCronogramaResumen(fila: FilaCronograma): CronogramaResumen {
    return {
      id: Number(fila.id_cronograma),
      idHito: Number(fila.id_hito),
      nombre: fila.nombre_cronograma,
      fechaInicio: String(fila.fecha_inicio).slice(0, 10),
      fechaFin: String(fila.fecha_fin).slice(0, 10),
      estado: fila.estado_cronograma,
      conteoActividades: {
        total: Number(fila.total_actividades ?? 0),
        activas: Number(fila.activas ?? 0),
        canceladas: Number(fila.canceladas ?? 0),
        finalizadas: Number(fila.finalizadas ?? 0),
      },
    };
  }
}
