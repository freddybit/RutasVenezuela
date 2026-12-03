import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { esCodigoPg, obtenerConstraintPg } from '../../../common/utils/postgres-error.util.js';
import type {
  ActualizarEntePublicoDto,
  AsignarCompetenciaDto,
  ConsultarCompetenciasDto,
  ConsultarEntesDto,
  CrearEntePublicoDto,
  SincronizarCompetenciasDto,
  SortCompetencia,
  SortEnte,
} from '../dto/ente.dto.js';
import type {
  CompetenciaMunicipio,
  EnteDetalle,
  EnteResumen,
  MensajeEliminacionEnte,
  MiEnteRespuesta,
  NivelTerritorial,
} from '../models/ente.model.js';

interface FilaEnte {
  id_ente_publico: string | number;
  id_perfil: string | number;
  rif: string;
  denominacion: string;
  nivel_territorial: NivelTerritorial;
  funcionario_enlace: string;
  decreto_adscripcion: string;
  total_competencias: string | number;
}

interface FilaCompetencia {
  id_competencia: string | number;
  id_municipio: string | number;
  nombre_municipio: string;
  id_estado: string | number;
  nombre_estado: string;
  total_hitos: string | number;
}

interface FilaTotal {
  total: string | number;
}

type EjecutorSql = Pick<EntityManager, 'query'>;

const ORDEN_ENTES_SQL: Record<SortEnte, string> = {
  denominacion: 'ep.denominacion',
  rif: 'ep.rif',
  nivelTerritorial: 'ep.nivel_territorial',
  funcionarioEnlace: 'ep.funcionario_enlace',
  totalCompetencias: 'COUNT(DISTINCT c.id_competencia)',
  id: 'ep.id_ente_publico',
};

const ORDEN_COMPETENCIAS_SQL: Record<SortCompetencia, string> = {
  municipio: 'm.nombre_municipio',
  estado: 'e.nombre_estado',
  id: 'c.id_competencia',
};

/**
 * Servicio de gestión de entes públicos patrimoniales, sus perfiles y competencias municipales (`[REQ-25]`, `D-20`).
 */
@Injectable()
export class EntesService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async obtenerMiEnte(idEnte: number): Promise<MiEnteRespuesta> {
    const detalle = await this.obtenerEnte(idEnte);
    const totalHitosCompetencia = detalle.competencias.reduce(
      (acum, comp) => acum + comp.totalHitos,
      0,
    );

    return {
      id: detalle.id,
      idPerfil: detalle.idPerfil,
      rif: detalle.rif,
      denominacion: detalle.denominacion,
      nivelTerritorial: detalle.nivelTerritorial,
      funcionarioEnlace: detalle.funcionarioEnlace,
      decretoAdscripcion: detalle.decretoAdscripcion,
      competencias: detalle.competencias,
      resumen: {
        totalMunicipios: detalle.competencias.length,
        totalHitosCompetencia,
      },
    };
  }

  async listarEntes(consulta: ConsultarEntesDto): Promise<ResultadoPaginado<EnteResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortEnte = consulta.sortBy ?? 'denominacion';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.nivelTerritorial) {
      params.push(consulta.nivelTerritorial);
      condiciones.push(`ep.nivel_territorial = $${params.length}`);
    }

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM competencia c2
          INNER JOIN municipio m2 ON m2.id_municipio = c2.id_municipio
          WHERE c2.id_ente_publico = ep.id_ente_publico
            AND m2.id_estado = $${params.length}
        )
      `);
    }

    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM competencia c3
          WHERE c3.id_ente_publico = ep.id_ente_publico
            AND c3.id_municipio = $${params.length}
        )
      `);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`
        (ep.rif ILIKE $${idx}
         OR ep.denominacion ILIKE $${idx}
         OR ep.funcionario_enlace ILIKE $${idx}
         OR ep.decreto_adscripcion ILIKE $${idx})
      `);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM ente_publico ep ${whereSql}`,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_ENTES_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaEnte[]>(
      `
        SELECT ep.id_ente_publico, ep.id_perfil, ep.rif, ep.denominacion,
               ep.nivel_territorial, ep.funcionario_enlace, ep.decreto_adscripcion,
               COUNT(DISTINCT c.id_competencia) AS total_competencias
        FROM ente_publico ep
        LEFT JOIN competencia c ON c.id_ente_publico = ep.id_ente_publico
        ${whereSql}
        GROUP BY ep.id_ente_publico, ep.id_perfil, ep.rif, ep.denominacion,
                 ep.nivel_territorial, ep.funcionario_enlace, ep.decreto_adscripcion
        ORDER BY ${columnaOrden} ${order}, ep.id_ente_publico ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearEnte(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async obtenerEnte(id: number, ejecutor?: EjecutorSql): Promise<EnteDetalle> {
    const db = ejecutor ?? this.dataSource;
    const filas = await db.query<FilaEnte[]>(
      `
        SELECT ep.id_ente_publico, ep.id_perfil, ep.rif, ep.denominacion,
               ep.nivel_territorial, ep.funcionario_enlace, ep.decreto_adscripcion,
               COUNT(DISTINCT c.id_competencia) AS total_competencias
        FROM ente_publico ep
        LEFT JOIN competencia c ON c.id_ente_publico = ep.id_ente_publico
        WHERE ep.id_ente_publico = $1
        GROUP BY ep.id_ente_publico, ep.id_perfil, ep.rif, ep.denominacion,
                 ep.nivel_territorial, ep.funcionario_enlace, ep.decreto_adscripcion
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el ente público especificado.');
    }

    const competencias = await this.obtenerListaCompetencias(id, db);
    return {
      ...this.mapearEnte(filas[0]),
      competencias,
    };
  }

  async crearEnte(dto: CrearEntePublicoDto): Promise<EnteDetalle> {
    const rifNormalizado = dto.rif.trim().toUpperCase();
    const denominacion = dto.denominacion.trim();
    const funcionarioEnlace = dto.funcionarioEnlace.trim();
    const decretoAdscripcion = dto.decretoAdscripcion.trim();
    const municipiosIds = dto.municipiosIds ?? [];

    try {
      const idEnteCreado = await this.dataSource.transaction(async (manager) => {
        if (municipiosIds.length > 0) {
          await this.validarMunicipiosExisten(municipiosIds, manager);
        }

        const perfiles = await manager.query<{ id_perfil: string | number }[]>(
          `INSERT INTO perfil (contrasena) VALUES ($1) RETURNING id_perfil`,
          [dto.contrasena],
        );
        const idPerfil = Number(perfiles[0].id_perfil);

        const entes = await manager.query<{ id_ente_publico: string | number }[]>(
          `
            INSERT INTO ente_publico (
              rif, denominacion, nivel_territorial,
              funcionario_enlace, decreto_adscripcion, id_perfil
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id_ente_publico
          `,
          [
            rifNormalizado,
            denominacion,
            dto.nivelTerritorial,
            funcionarioEnlace,
            decretoAdscripcion,
            idPerfil,
          ],
        );
        const idEnte = Number(entes[0].id_ente_publico);

        for (const idMunicipio of municipiosIds) {
          await manager.query(
            `INSERT INTO competencia (id_ente_publico, id_municipio) VALUES ($1, $2)`,
            [idEnte, idMunicipio],
          );
        }

        return idEnte;
      });

      return this.obtenerEnte(idEnteCreado);
    } catch (error) {
      this.traducirConflictoEnte(error);
      throw error;
    }
  }

  async actualizarEnte(id: number, dto: ActualizarEntePublicoDto): Promise<EnteDetalle> {
    const actual = await this.obtenerEnte(id);

    const denominacion =
      dto.denominacion !== undefined ? dto.denominacion.trim() : actual.denominacion;
    const nivelTerritorial = dto.nivelTerritorial ?? actual.nivelTerritorial;
    const funcionarioEnlace =
      dto.funcionarioEnlace !== undefined ? dto.funcionarioEnlace.trim() : actual.funcionarioEnlace;
    const decretoAdscripcion =
      dto.decretoAdscripcion !== undefined
        ? dto.decretoAdscripcion.trim()
        : actual.decretoAdscripcion;

    try {
      await this.dataSource.transaction(async (manager) => {
        if (dto.municipiosIds !== undefined && dto.municipiosIds.length > 0) {
          await this.validarMunicipiosExisten(dto.municipiosIds, manager);
        }

        await manager.query(
          `
            UPDATE ente_publico
            SET denominacion = $1,
                nivel_territorial = $2,
                funcionario_enlace = $3,
                decreto_adscripcion = $4
            WHERE id_ente_publico = $5
          `,
          [denominacion, nivelTerritorial, funcionarioEnlace, decretoAdscripcion, id],
        );

        if (dto.contrasena !== undefined) {
          await manager.query(`UPDATE perfil SET contrasena = $1 WHERE id_perfil = $2`, [
            dto.contrasena,
            actual.idPerfil,
          ]);
        }

        if (dto.municipiosIds !== undefined) {
          await this.reemplazarCompetencias(id, dto.municipiosIds, manager);
        }
      });
    } catch (error) {
      this.traducirConflictoEnte(error);
      throw error;
    }

    return this.obtenerEnte(id);
  }

  async eliminarEnte(id: number): Promise<MensajeEliminacionEnte> {
    const actual = await this.obtenerEnte(id);

    const reportes = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM reporte_ruta
        WHERE id_ente_verifica = $1
           OR id_ente_cierra = $1
           OR id_perfil_genera = $2
      `,
      [id, actual.idPerfil],
    );

    if (Number(reportes[0]?.total ?? 0) > 0) {
      throw new ConflictException(
        'No se puede eliminar el ente público porque está asociado a reportes de incidencias en ruta.',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.query(`DELETE FROM competencia WHERE id_ente_publico = $1`, [id]);
      await manager.query(`DELETE FROM ente_publico WHERE id_ente_publico = $1`, [id]);
      await manager.query(`DELETE FROM perfil WHERE id_perfil = $1`, [actual.idPerfil]);
    });

    return { mensaje: 'Ente público eliminado correctamente.', id };
  }

  // =========================================================================
  // COMPETENCIAS MUNICIPALES
  // =========================================================================

  async listarCompetencias(
    idEnte: number,
    consulta: ConsultarCompetenciasDto,
  ): Promise<ResultadoPaginado<CompetenciaMunicipio>> {
    await this.asegurarEnteExiste(idEnte);

    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortCompetencia = consulta.sortBy ?? 'municipio';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = ['c.id_ente_publico = $1'];
    const params: unknown[] = [idEnte];

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`m.id_estado = $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`(m.nombre_municipio ILIKE $${idx} OR e.nombre_estado ILIKE $${idx})`);
    }

    const whereSql = `WHERE ${condiciones.join(' AND ')}`;

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM competencia c
        INNER JOIN municipio m ON m.id_municipio = c.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_COMPETENCIAS_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaCompetencia[]>(
      `
        SELECT c.id_competencia, m.id_municipio, m.nombre_municipio,
               e.id_estado, e.nombre_estado,
               COUNT(DISTINCT h.id_hito) AS total_hitos
        FROM competencia c
        INNER JOIN municipio m ON m.id_municipio = c.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN parroquia p ON p.id_municipio = m.id_municipio
        LEFT JOIN hito h ON h.id_parroquia = p.id_parroquia
        ${whereSql}
        GROUP BY c.id_competencia, m.id_municipio, m.nombre_municipio,
                 e.id_estado, e.nombre_estado
        ORDER BY ${columnaOrden} ${order}, c.id_competencia ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearCompetencia(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async sincronizarCompetencias(
    idEnte: number,
    dto: SincronizarCompetenciasDto,
  ): Promise<EnteDetalle> {
    await this.asegurarEnteExiste(idEnte);

    await this.dataSource.transaction(async (manager) => {
      if (dto.municipiosIds.length > 0) {
        await this.validarMunicipiosExisten(dto.municipiosIds, manager);
      }
      await this.reemplazarCompetencias(idEnte, dto.municipiosIds, manager);
    });

    return this.obtenerEnte(idEnte);
  }

  async agregarCompetencia(
    idEnte: number,
    dto: AsignarCompetenciaDto,
  ): Promise<CompetenciaMunicipio> {
    await this.asegurarEnteExiste(idEnte);
    await this.asegurarMunicipioExiste(dto.idMunicipio);

    try {
      await this.dataSource.query(
        `INSERT INTO competencia (id_ente_publico, id_municipio) VALUES ($1, $2)`,
        [idEnte, dto.idMunicipio],
      );
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException('El ente público ya posee competencia sobre ese municipio.');
      }
      throw error;
    }

    const lista = await this.obtenerListaCompetencias(idEnte, this.dataSource);
    const creada = lista.find((c) => c.idMunicipio === dto.idMunicipio);
    if (!creada) {
      throw new NotFoundException('No se pudo recuperar la competencia recién registrada.');
    }
    return creada;
  }

  async eliminarCompetencia(
    idEnte: number,
    idMunicipio: number,
  ): Promise<{ mensaje: string; idEnte: number; idMunicipio: number }> {
    await this.asegurarEnteExiste(idEnte);

    const eliminadas = await this.dataSource.query<{ id_competencia: string | number }[]>(
      `
        DELETE FROM competencia
        WHERE id_ente_publico = $1 AND id_municipio = $2
        RETURNING id_competencia
      `,
      [idEnte, idMunicipio],
    );

    if (eliminadas.length === 0) {
      throw new NotFoundException('El ente público no tiene asignada competencia en ese municipio.');
    }

    return {
      mensaje: 'Competencia municipal eliminada correctamente.',
      idEnte,
      idMunicipio,
    };
  }

  // =========================================================================
  // UTILIDADES PRIVADAS
  // =========================================================================

  private async obtenerListaCompetencias(
    idEnte: number,
    db: EjecutorSql,
  ): Promise<CompetenciaMunicipio[]> {
    const filas = await db.query<FilaCompetencia[]>(
      `
        SELECT c.id_competencia, m.id_municipio, m.nombre_municipio,
               e.id_estado, e.nombre_estado,
               COUNT(DISTINCT h.id_hito) AS total_hitos
        FROM competencia c
        INNER JOIN municipio m ON m.id_municipio = c.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN parroquia p ON p.id_municipio = m.id_municipio
        LEFT JOIN hito h ON h.id_parroquia = p.id_parroquia
        WHERE c.id_ente_publico = $1
        GROUP BY c.id_competencia, m.id_municipio, m.nombre_municipio,
                 e.id_estado, e.nombre_estado
        ORDER BY e.nombre_estado ASC, m.nombre_municipio ASC
      `,
      [idEnte],
    );

    return filas.map((f) => this.mapearCompetencia(f));
  }

  private async reemplazarCompetencias(
    idEnte: number,
    municipiosIds: number[],
    manager: EntityManager,
  ): Promise<void> {
    await manager.query(`DELETE FROM competencia WHERE id_ente_publico = $1`, [idEnte]);
    for (const idMunicipio of municipiosIds) {
      await manager.query(
        `INSERT INTO competencia (id_ente_publico, id_municipio) VALUES ($1, $2)`,
        [idEnte, idMunicipio],
      );
    }
  }

  private async validarMunicipiosExisten(
    municipiosIds: number[],
    db: EjecutorSql,
  ): Promise<void> {
    const filas = await db.query<{ id_municipio: string | number }[]>(
      `SELECT id_municipio FROM municipio WHERE id_municipio = ANY($1::numeric[])`,
      [municipiosIds],
    );
    if (filas.length !== municipiosIds.length) {
      throw new BadRequestException(
        'Uno o más municipios seleccionados para competencia no existen.',
      );
    }
  }

  private async asegurarEnteExiste(idEnte: number): Promise<void> {
    const filas = await this.dataSource.query<{ id_ente_publico: string | number }[]>(
      `SELECT id_ente_publico FROM ente_publico WHERE id_ente_publico = $1 LIMIT 1`,
      [idEnte],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el ente público especificado.');
    }
  }

  private async asegurarMunicipioExiste(idMunicipio: number): Promise<void> {
    const filas = await this.dataSource.query<{ id_municipio: string | number }[]>(
      `SELECT id_municipio FROM municipio WHERE id_municipio = $1 LIMIT 1`,
      [idMunicipio],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el municipio especificado.');
    }
  }

  private traducirConflictoEnte(error: unknown): void {
    if (!esCodigoPg(error, '23505')) {
      return;
    }
    const constraint = obtenerConstraintPg(error);
    if (constraint?.includes('denominacion')) {
      throw new ConflictException('Ya existe un ente público registrado con esa denominación.');
    }
    throw new ConflictException('Ya existe un ente público registrado con ese RIF o denominación.');
  }

  private mapearEnte(fila: FilaEnte): EnteResumen {
    return {
      id: Number(fila.id_ente_publico),
      idPerfil: Number(fila.id_perfil),
      rif: fila.rif,
      denominacion: fila.denominacion,
      nivelTerritorial: fila.nivel_territorial,
      funcionarioEnlace: fila.funcionario_enlace,
      decretoAdscripcion: fila.decreto_adscripcion,
      totalCompetencias: Number(fila.total_competencias ?? 0),
    };
  }

  private mapearCompetencia(fila: FilaCompetencia): CompetenciaMunicipio {
    return {
      idCompetencia: Number(fila.id_competencia),
      idMunicipio: Number(fila.id_municipio),
      nombreMunicipio: fila.nombre_municipio,
      idEstado: Number(fila.id_estado),
      nombreEstado: fila.nombre_estado,
      totalHitos: Number(fila.total_hitos ?? 0),
    };
  }
}
