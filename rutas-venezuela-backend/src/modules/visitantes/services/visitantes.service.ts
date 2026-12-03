import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import { esCodigoPg } from '../../../common/utils/postgres-error.util.js';
import type {
  ActualizarMiPerfilDto,
  ActualizarVisitanteAdminDto,
  CambiarEstadoVisitanteDto,
  ConsultarVisitantesDto,
  CrearVisitanteDto,
  SortVisitante,
} from '../dto/visitante.dto.js';
import type {
  EstadoCuentaVisitante,
  GrupoSanguineo,
  RegistroVisitanteRespuesta,
  VisitanteDetalle,
  VisitanteResumen,
} from '../models/visitante.model.js';

interface FilaVisitante {
  id_visitante: string | number;
  id_perfil: string | number;
  cedula_pasaporte: string;
  nombres: string;
  apellidos: string;
  pais_origen: string;
  idioma_nativo: string;
  telefono_emergencia: string;
  grupo_sanguineo: GrupoSanguineo;
  especificaciones_accesibilidad: string | null;
  estado_cuenta: EstadoCuentaVisitante;
  codigo_pasaporte: string | null;
  estado_pasaporte: EstadoCuentaVisitante | null;
  fecha_apertura: Date | string | null;
  rango_actual: string | null;
  sellos_validos: string | number;
  insignias_obtenidas?: string | number;
  rutas_completadas?: string | number;
}

interface FilaTotal {
  total: string | number;
}

type EjecutorSql = Pick<EntityManager, 'query'>;

const ORDEN_VISITANTES_SQL: Record<SortVisitante, string> = {
  apellidos: 'v.apellidos',
  cedulaPasaporte: 'v.cedula_pasaporte',
  paisOrigen: 'v.pais_origen',
  estadoCuenta: 'v.estado_cuenta',
  rango: 'COALESCE(re.sellos_minimos, -1)',
  sellosValidos: 'COALESCE(sellos.total_sellos, 0)',
  id: 'v.id_visitante',
};

/**
 * Servicio de registro público, perfil personal y gestión administrativa de visitantes (`[REQ-22]`).
 */
@Injectable()
export class VisitantesService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async registrarPublico(dto: CrearVisitanteDto): Promise<RegistroVisitanteRespuesta> {
    const visitante = await this.crearVisitanteTransaccional(dto);
    return {
      visitante,
      sesion: {
        id: visitante.id,
        idPerfil: visitante.idPerfil,
        rol: Rol.VISITANTE,
        nombre: `${visitante.nombres} ${visitante.apellidos}`.trim(),
        subtitulo: visitante.cedulaPasaporte,
      },
    };
  }

  async crearVisitanteAdmin(dto: CrearVisitanteDto): Promise<VisitanteDetalle> {
    return this.crearVisitanteTransaccional(dto);
  }

  async listarVisitantes(
    consulta: ConsultarVisitantesDto,
  ): Promise<ResultadoPaginado<VisitanteResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 20;
    const sortBy: SortVisitante = consulta.sortBy ?? 'apellidos';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.estadoCuenta) {
      params.push(consulta.estadoCuenta);
      condiciones.push(`v.estado_cuenta = $${params.length}`);
    }

    if (consulta.grupoSanguineo) {
      params.push(consulta.grupoSanguineo);
      condiciones.push(`v.grupo_sanguineo = $${params.length}`);
    }

    if (consulta.conAccesibilidad === 'true') {
      condiciones.push(
        `v.especificaciones_accesibilidad IS NOT NULL AND TRIM(v.especificaciones_accesibilidad) <> ''`,
      );
    } else if (consulta.conAccesibilidad === 'false') {
      condiciones.push(
        `(v.especificaciones_accesibilidad IS NULL OR TRIM(v.especificaciones_accesibilidad) = '')`,
      );
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`
        (v.cedula_pasaporte ILIKE $${idx}
         OR v.nombres ILIKE $${idx}
         OR v.apellidos ILIKE $${idx}
         OR (v.nombres || ' ' || v.apellidos) ILIKE $${idx}
         OR v.pais_origen ILIKE $${idx}
         OR COALESCE(pt.codigo_pasaporte, '') ILIKE $${idx})
      `);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM visitante v
        LEFT JOIN pasaporte_turistico pt ON pt.id_visitante = v.id_visitante
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_VISITANTES_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaVisitante[]>(
      `
        SELECT v.id_visitante,
               v.id_perfil,
               v.cedula_pasaporte,
               v.nombres,
               v.apellidos,
               v.pais_origen,
               v.idioma_nativo,
               v.telefono_emergencia,
               v.grupo_sanguineo,
               v.especificaciones_accesibilidad,
               v.estado_cuenta,
               pt.codigo_pasaporte,
               pt.estado_pasaporte,
               pt.fecha_apertura,
               re.nombre_rango AS rango_actual,
               COALESCE(sellos.total_sellos, 0) AS sellos_validos
        FROM visitante v
        LEFT JOIN pasaporte_turistico pt ON pt.id_visitante = v.id_visitante
        LEFT JOIN rango_explorador re ON re.id_rango_explorador = pt.id_rango_explorador
        LEFT JOIN (
          SELECT id_visitante, COUNT(*) AS total_sellos
          FROM paso
          WHERE validado = TRUE
          GROUP BY id_visitante
        ) sellos ON sellos.id_visitante = v.id_visitante
        ${whereSql}
        ORDER BY ${columnaOrden} ${order}, v.id_visitante ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((fila) => this.mapearVisitanteResumen(fila)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async obtenerVisitante(id: number): Promise<VisitanteDetalle> {
    return this.obtenerVisitanteInterno(id, this.dataSource);
  }

  async obtenerMiPerfil(idVisitante: number): Promise<VisitanteDetalle> {
    return this.obtenerVisitanteInterno(idVisitante, this.dataSource);
  }

  async actualizarMiPerfil(
    idVisitante: number,
    dto: ActualizarMiPerfilDto,
  ): Promise<VisitanteDetalle> {
    await this.dataSource.transaction(async (manager) => {
      const idPerfil = await this.obtenerIdPerfilVisitante(idVisitante, manager);

      const sets: string[] = [];
      const params: unknown[] = [];

      if (dto.paisOrigen !== undefined) {
        params.push(dto.paisOrigen);
        sets.push(`pais_origen = $${params.length}`);
      }
      if (dto.idiomaNativo !== undefined) {
        params.push(dto.idiomaNativo);
        sets.push(`idioma_nativo = $${params.length}`);
      }
      if (dto.telefonoEmergencia !== undefined) {
        params.push(dto.telefonoEmergencia);
        sets.push(`telefono_emergencia = $${params.length}`);
      }
      if (dto.especificacionesAccesibilidad !== undefined) {
        const valorLimpio =
          dto.especificacionesAccesibilidad && dto.especificacionesAccesibilidad.trim().length > 0
            ? dto.especificacionesAccesibilidad.trim()
            : null;
        params.push(valorLimpio);
        sets.push(`especificaciones_accesibilidad = $${params.length}`);
      }

      if (sets.length > 0) {
        params.push(idVisitante);
        await manager.query(
          `UPDATE visitante SET ${sets.join(', ')} WHERE id_visitante = $${params.length}`,
          params,
        );
      }

      if (dto.nuevaContrasena !== undefined) {
        await manager.query(`UPDATE perfil SET contrasena = $1 WHERE id_perfil = $2`, [
          dto.nuevaContrasena,
          idPerfil,
        ]);
      }
    });

    return this.obtenerVisitanteInterno(idVisitante, this.dataSource);
  }

  async actualizarVisitanteAdmin(
    idVisitante: number,
    dto: ActualizarVisitanteAdminDto,
  ): Promise<VisitanteDetalle> {
    await this.dataSource.transaction(async (manager) => {
      const idPerfil = await this.obtenerIdPerfilVisitante(idVisitante, manager);

      const sets: string[] = [];
      const params: unknown[] = [];

      if (dto.nombres !== undefined) {
        params.push(dto.nombres);
        sets.push(`nombres = $${params.length}`);
      }
      if (dto.apellidos !== undefined) {
        params.push(dto.apellidos);
        sets.push(`apellidos = $${params.length}`);
      }
      if (dto.paisOrigen !== undefined) {
        params.push(dto.paisOrigen);
        sets.push(`pais_origen = $${params.length}`);
      }
      if (dto.idiomaNativo !== undefined) {
        params.push(dto.idiomaNativo);
        sets.push(`idioma_nativo = $${params.length}`);
      }
      if (dto.telefonoEmergencia !== undefined) {
        params.push(dto.telefonoEmergencia);
        sets.push(`telefono_emergencia = $${params.length}`);
      }
      if (dto.grupoSanguineo !== undefined) {
        params.push(dto.grupoSanguineo);
        sets.push(`grupo_sanguineo = $${params.length}`);
      }
      if (dto.especificacionesAccesibilidad !== undefined) {
        const valorLimpio =
          dto.especificacionesAccesibilidad && dto.especificacionesAccesibilidad.trim().length > 0
            ? dto.especificacionesAccesibilidad.trim()
            : null;
        params.push(valorLimpio);
        sets.push(`especificaciones_accesibilidad = $${params.length}`);
      }

      if (sets.length > 0) {
        params.push(idVisitante);
        await manager.query(
          `UPDATE visitante SET ${sets.join(', ')} WHERE id_visitante = $${params.length}`,
          params,
        );
      }

      if (dto.nuevaContrasena !== undefined) {
        await manager.query(`UPDATE perfil SET contrasena = $1 WHERE id_perfil = $2`, [
          dto.nuevaContrasena,
          idPerfil,
        ]);
      }
    });

    return this.obtenerVisitanteInterno(idVisitante, this.dataSource);
  }

  async cambiarEstadoVisitante(
    idVisitante: number,
    dto: CambiarEstadoVisitanteDto,
  ): Promise<VisitanteDetalle> {
    const actualizadas = await this.dataSource.query<{ id_visitante: string | number }[]>(
      `
        UPDATE visitante
        SET estado_cuenta = $1
        WHERE id_visitante = $2
        RETURNING id_visitante
      `,
      [dto.estadoCuenta, idVisitante],
    );

    if (actualizadas.length === 0) {
      throw new NotFoundException('No se encontró el visitante especificado.');
    }

    return this.obtenerVisitanteInterno(idVisitante, this.dataSource);
  }

  // =========================================================================
  // UTILIDADES PRIVADAS
  // =========================================================================

  private async crearVisitanteTransaccional(dto: CrearVisitanteDto): Promise<VisitanteDetalle> {
    let idVisitanteCreado = 0;

    try {
      await this.dataSource.transaction(async (manager) => {
        await this.validarCedulaDisponible(dto.cedulaPasaporte, manager);

        const filasPerfil = await manager.query<{ id_perfil: string | number }[]>(
          `INSERT INTO perfil (contrasena) VALUES ($1) RETURNING id_perfil`,
          [dto.contrasena],
        );
        const idPerfil = Number(filasPerfil[0].id_perfil);

        const accesibilidad =
          dto.especificacionesAccesibilidad && dto.especificacionesAccesibilidad.trim().length > 0
            ? dto.especificacionesAccesibilidad.trim()
            : null;

        const filasVisitante = await manager.query<{ id_visitante: string | number }[]>(
          `
            INSERT INTO visitante (
              cedula_pasaporte,
              nombres,
              apellidos,
              pais_origen,
              idioma_nativo,
              telefono_emergencia,
              grupo_sanguineo,
              especificaciones_accesibilidad,
              estado_cuenta,
              id_perfil
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'activo', $9)
            RETURNING id_visitante
          `,
          [
            dto.cedulaPasaporte,
            dto.nombres,
            dto.apellidos,
            dto.paisOrigen,
            dto.idiomaNativo,
            dto.telefonoEmergencia,
            dto.grupoSanguineo,
            accesibilidad,
            idPerfil,
          ],
        );

        idVisitanteCreado = Number(filasVisitante[0].id_visitante);
      });
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          'Ya existe una cuenta registrada con esa cédula o pasaporte.',
        );
      }
      throw error;
    }

    return this.obtenerVisitanteInterno(idVisitanteCreado, this.dataSource);
  }

  private async validarCedulaDisponible(
    cedulaPasaporte: string,
    db: EjecutorSql,
  ): Promise<void> {
    const enVisitante = await db.query<{ id_visitante: string | number }[]>(
      `SELECT id_visitante FROM visitante WHERE cedula_pasaporte = $1 LIMIT 1`,
      [cedulaPasaporte],
    );
    if (enVisitante.length > 0) {
      throw new ConflictException('Ya existe un visitante registrado con esa cédula o pasaporte.');
    }

    const enAdmin = await db.query<{ id_administrador: string | number }[]>(
      `SELECT id_administrador FROM administrador WHERE cedula_pasaporte = $1 LIMIT 1`,
      [cedulaPasaporte],
    );
    if (enAdmin.length > 0) {
      throw new ConflictException(
        '[RR-69] La cédula o pasaporte ya pertenece a un administrador registrado.',
      );
    }
  }

  private async obtenerIdPerfilVisitante(idVisitante: number, db: EjecutorSql): Promise<number> {
    const filas = await db.query<{ id_perfil: string | number }[]>(
      `SELECT id_perfil FROM visitante WHERE id_visitante = $1 LIMIT 1`,
      [idVisitante],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el visitante especificado.');
    }
    return Number(filas[0].id_perfil);
  }

  private async obtenerVisitanteInterno(
    idVisitante: number,
    db: EjecutorSql,
  ): Promise<VisitanteDetalle> {
    const filas = await db.query<FilaVisitante[]>(
      `
        SELECT v.id_visitante,
               v.id_perfil,
               v.cedula_pasaporte,
               v.nombres,
               v.apellidos,
               v.pais_origen,
               v.idioma_nativo,
               v.telefono_emergencia,
               v.grupo_sanguineo,
               v.especificaciones_accesibilidad,
               v.estado_cuenta,
               pt.codigo_pasaporte,
               pt.estado_pasaporte,
               pt.fecha_apertura,
               re.nombre_rango AS rango_actual,
               (
                 SELECT COUNT(*)
                 FROM paso p
                 WHERE p.id_visitante = v.id_visitante AND p.validado = TRUE
               ) AS sellos_validos,
               (
                 SELECT COUNT(*)
                 FROM logro l
                 WHERE l.id_pasaporte_turistico = pt.id_pasaporte_turistico
               ) AS insignias_obtenidas,
               (
                 SELECT COUNT(*)
                 FROM recorrido r
                 WHERE r.id_visitante = v.id_visitante AND r.completado = TRUE
               ) AS rutas_completadas
        FROM visitante v
        LEFT JOIN pasaporte_turistico pt ON pt.id_visitante = v.id_visitante
        LEFT JOIN rango_explorador re ON re.id_rango_explorador = pt.id_rango_explorador
        WHERE v.id_visitante = $1
        LIMIT 1
      `,
      [idVisitante],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el visitante especificado.');
    }

    const fila = filas[0];
    return {
      ...this.mapearVisitanteResumen(fila),
      fechaAperturaPasaporte: fila.fecha_apertura
        ? new Date(fila.fecha_apertura).toISOString()
        : null,
      insigniasObtenidas: Number(fila.insignias_obtenidas ?? 0),
      rutasCompletadas: Number(fila.rutas_completadas ?? 0),
    };
  }

  private mapearVisitanteResumen(fila: FilaVisitante): VisitanteResumen {
    return {
      id: Number(fila.id_visitante),
      idPerfil: Number(fila.id_perfil),
      cedulaPasaporte: fila.cedula_pasaporte,
      nombres: fila.nombres,
      apellidos: fila.apellidos,
      paisOrigen: fila.pais_origen,
      idiomaNativo: fila.idioma_nativo,
      telefonoEmergencia: fila.telefono_emergencia,
      grupoSanguineo: fila.grupo_sanguineo,
      especificacionesAccesibilidad: fila.especificaciones_accesibilidad ?? null,
      estadoCuenta: fila.estado_cuenta,
      codigoPasaporte: fila.codigo_pasaporte ?? null,
      estadoPasaporte: fila.estado_pasaporte ?? null,
      rangoActual: fila.rango_actual ?? null,
      sellosValidos: Number(fila.sellos_validos ?? 0),
    };
  }
}
