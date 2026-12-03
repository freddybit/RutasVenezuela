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
  ActualizarUbicacionDto,
  ConsultarUbicacionesDto,
  SortUbicacion,
  UbicacionHitoDto,
} from '../dto/ubicacion.dto.js';
import type {
  MensajeEliminacionUbicacion,
  ResultadoObtenerOCrearUbicacion,
  UbicacionResumen,
} from '../models/hito.model.js';

interface FilaUbicacion {
  id_ubicacion_geografica: string | number;
  latitud: string | number;
  longitud: string | number;
  elevacion_sobre_nivel_mar: string | number;
  altura_dentro_estructura: string | number;
  usos_hitos: string | number;
  usos_comercios: string | number;
  usos_paradas: string | number;
}

interface FilaTotal {
  total: string | number;
}

type EjecutorSql = Pick<EntityManager, 'query'>;

const CONSULTA_BASE_UBICACION = `
  SELECT u.id_ubicacion_geografica,
         u.latitud,
         u.longitud,
         u.elevacion_sobre_nivel_mar,
         u.altura_dentro_estructura,
         (SELECT COUNT(*) FROM hito h WHERE h.id_ubicacion_geografica = u.id_ubicacion_geografica) AS usos_hitos,
         (SELECT COUNT(*) FROM comercio c WHERE c.id_ubicacion_geografica = u.id_ubicacion_geografica) AS usos_comercios,
         (SELECT COUNT(*) FROM parada_transporte pt WHERE pt.id_ubicacion_geografica = u.id_ubicacion_geografica) AS usos_paradas
  FROM ubicacion_geografica u
`;

const ORDEN_UBICACIONES_SQL: Record<SortUbicacion, string> = {
  id: 'u.id_ubicacion_geografica',
  latitud: 'u.latitud',
  longitud: 'u.longitud',
  elevacion: 'u.elevacion_sobre_nivel_mar',
  altura: 'u.altura_dentro_estructura',
};

/**
 * Servicio de gestión de ubicaciones geográficas 3D (`[REQ-03]`, `[RR-02]`).
 * Exportado para reutilización por Hitos, Comercios y Paradas de transporte.
 */
@Injectable()
export class UbicacionesService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async listarUbicaciones(
    consulta: ConsultarUbicacionesDto,
  ): Promise<ResultadoPaginado<UbicacionResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortUbicacion = consulta.sortBy ?? 'id';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.latitud !== undefined) {
      params.push(consulta.latitud);
      condiciones.push(`u.latitud = $${params.length}`);
    }

    if (consulta.longitud !== undefined) {
      params.push(consulta.longitud);
      condiciones.push(`u.longitud = $${params.length}`);
    }

    if (consulta.soloSinUso === true) {
      condiciones.push(`
        NOT EXISTS (SELECT 1 FROM hito h WHERE h.id_ubicacion_geografica = u.id_ubicacion_geografica)
        AND NOT EXISTS (SELECT 1 FROM comercio c WHERE c.id_ubicacion_geografica = u.id_ubicacion_geografica)
        AND NOT EXISTS (SELECT 1 FROM parada_transporte pt WHERE pt.id_ubicacion_geografica = u.id_ubicacion_geografica)
      `);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`(
        u.id_ubicacion_geografica::text ILIKE $${idx}
        OR u.latitud::text ILIKE $${idx}
        OR u.longitud::text ILIKE $${idx}
        OR u.elevacion_sobre_nivel_mar::text ILIKE $${idx}
        OR u.altura_dentro_estructura::text ILIKE $${idx}
      )`);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM ubicacion_geografica u ${whereSql}`,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_UBICACIONES_SQL[sortBy] ?? ORDEN_UBICACIONES_SQL.id;
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaUbicacion[]>(
      `
        ${CONSULTA_BASE_UBICACION}
        ${whereSql}
        ORDER BY ${columnaOrden} ${order}, u.id_ubicacion_geografica ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((fila) => this.mapearUbicacion(fila)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async obtenerUbicacion(id: number, ejecutor?: EjecutorSql): Promise<UbicacionResumen> {
    const db = ejecutor ?? this.dataSource;
    const filas = await db.query<FilaUbicacion[]>(
      `
        ${CONSULTA_BASE_UBICACION}
        WHERE u.id_ubicacion_geografica = $1
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la ubicación geográfica especificada.');
    }

    return this.mapearUbicacion(filas[0]);
  }

  /**
   * Busca una ubicación 3D por su cuádrupla exacta o la crea de forma idempotente (`[REQ-03]`, `[RR-02]`).
   */
  async obtenerOCrear(
    dto: UbicacionHitoDto,
    manager?: EntityManager,
  ): Promise<ResultadoObtenerOCrearUbicacion> {
    this.validarCoordenadas(dto);
    const db: EjecutorSql = manager ?? this.dataSource;

    const existente = await this.buscarPorCuadrupla(dto, db);
    if (existente) {
      return { ubicacion: existente, creada: false };
    }

    try {
      const filas = await db.query<{ id_ubicacion_geografica: string | number }[]>(
        `
          INSERT INTO ubicacion_geografica (
            latitud,
            longitud,
            elevacion_sobre_nivel_mar,
            altura_dentro_estructura
          )
          VALUES ($1, $2, $3, $4)
          RETURNING id_ubicacion_geografica
        `,
        [
          dto.latitud,
          dto.longitud,
          dto.elevacionSobreNivelMar,
          dto.alturaDentroEstructura,
        ],
      );
      const ubicacion = await this.obtenerUbicacion(
        Number(filas[0].id_ubicacion_geografica),
        db,
      );
      return { ubicacion, creada: true };
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        const concurrente = await this.buscarPorCuadrupla(dto, db);
        if (concurrente) {
          return { ubicacion: concurrente, creada: false };
        }
      }
      throw error;
    }
  }

  async actualizarUbicacion(id: number, dto: ActualizarUbicacionDto): Promise<UbicacionResumen> {
    const actual = await this.obtenerUbicacion(id);
    const combinada: UbicacionHitoDto = {
      latitud: dto.latitud ?? actual.latitud,
      longitud: dto.longitud ?? actual.longitud,
      elevacionSobreNivelMar: dto.elevacionSobreNivelMar ?? actual.elevacionSobreNivelMar,
      alturaDentroEstructura: dto.alturaDentroEstructura ?? actual.alturaDentroEstructura,
    };

    this.validarCoordenadas(combinada);

    try {
      await this.dataSource.query(
        `
          UPDATE ubicacion_geografica
          SET latitud = $1,
              longitud = $2,
              elevacion_sobre_nivel_mar = $3,
              altura_dentro_estructura = $4
          WHERE id_ubicacion_geografica = $5
        `,
        [
          combinada.latitud,
          combinada.longitud,
          combinada.elevacionSobreNivelMar,
          combinada.alturaDentroEstructura,
          id,
        ],
      );
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          'Ya existe otra ubicación geográfica registrada con exactamente esas coordenadas 3D.',
        );
      }
      throw error;
    }

    return this.obtenerUbicacion(id);
  }

  async eliminarUbicacion(id: number): Promise<MensajeEliminacionUbicacion> {
    const actual = await this.obtenerUbicacion(id);

    if (actual.usos.total > 0) {
      throw new ConflictException(
        `No se puede eliminar la ubicación porque está referenciada (${actual.usos.hitos} hitos, ${actual.usos.comercios} comercios, ${actual.usos.paradas} paradas).`,
      );
    }

    await this.dataSource.query(
      `DELETE FROM ubicacion_geografica WHERE id_ubicacion_geografica = $1`,
      [id],
    );

    return {
      mensaje: 'Ubicación geográfica eliminada correctamente.',
      id,
    };
  }

  private async buscarPorCuadrupla(
    dto: UbicacionHitoDto,
    db: EjecutorSql,
  ): Promise<UbicacionResumen | null> {
    const filas = await db.query<FilaUbicacion[]>(
      `
        ${CONSULTA_BASE_UBICACION}
        WHERE u.latitud = $1
          AND u.longitud = $2
          AND u.elevacion_sobre_nivel_mar = $3
          AND u.altura_dentro_estructura = $4
        LIMIT 1
      `,
      [dto.latitud, dto.longitud, dto.elevacionSobreNivelMar, dto.alturaDentroEstructura],
    );
    return filas.length > 0 ? this.mapearUbicacion(filas[0]) : null;
  }

  private validarCoordenadas(dto: UbicacionHitoDto): void {
    if (dto.latitud < -90 || dto.latitud > 90) {
      throw new BadRequestException('RR-02: La latitud debe estar entre -90 y 90 grados.');
    }
    if (dto.longitud < -180 || dto.longitud > 180) {
      throw new BadRequestException('RR-02: La longitud debe estar entre -180 y 180 grados.');
    }
    if (dto.alturaDentroEstructura < 0) {
      throw new BadRequestException(
        'RR-02: La altura dentro de la estructura no puede ser negativa.',
      );
    }
  }

  private mapearUbicacion(fila: FilaUbicacion): UbicacionResumen {
    const hitos = Number(fila.usos_hitos ?? 0);
    const comercios = Number(fila.usos_comercios ?? 0);
    const paradas = Number(fila.usos_paradas ?? 0);

    return {
      id: Number(fila.id_ubicacion_geografica),
      latitud: Number(fila.latitud),
      longitud: Number(fila.longitud),
      elevacionSobreNivelMar: Number(fila.elevacion_sobre_nivel_mar),
      alturaDentroEstructura: Number(fila.altura_dentro_estructura),
      usos: {
        hitos,
        comercios,
        paradas,
        total: hitos + comercios + paradas,
      },
    };
  }
}
