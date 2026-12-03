import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { esCodigoPg } from '../../../common/utils/postgres-error.util.js';
import type {
  ActualizarEstadoDto,
  ConsultarEstadosDto,
  CrearEstadoDto,
  SortEstado,
} from '../dto/estado.dto.js';
import type {
  ActualizarMunicipioDto,
  ConsultarMunicipiosDto,
  CrearMunicipioDto,
  SortMunicipio,
} from '../dto/municipio.dto.js';
import type {
  ActualizarParroquiaDto,
  ConsultarParroquiasDto,
  CrearParroquiaDto,
  SortParroquia,
} from '../dto/parroquia.dto.js';
import type {
  EstadoCreado,
  EstadoResumen,
  MensajeEliminacion,
  MunicipioBasico,
  MunicipioResumen,
  ParroquiaResumen,
} from '../models/territorio.model.js';

interface FilaEstado {
  id_estado: string | number;
  nombre_estado: string;
  total_municipios: string | number;
  total_parroquias: string | number;
  total_hitos: string | number;
}

interface FilaMunicipio {
  id_municipio: string | number;
  id_estado: string | number;
  nombre_estado: string;
  nombre_municipio: string;
  total_parroquias: string | number;
  total_hitos: string | number;
  ocurrencias_nombre: string | number;
}

interface FilaParroquia {
  id_parroquia: string | number;
  id_municipio: string | number;
  nombre_municipio: string;
  id_estado: string | number;
  nombre_estado: string;
  nombre_parroquia: string;
  total_hitos: string | number;
  disponibles: string | number;
  en_restauracion: string | number;
  clausurados: string | number;
  cerrados: string | number;
  ocurrencias_nombre: string | number;
}

interface FilaTotal {
  total: string | number;
}

interface FilaDependenciasEstado {
  hitos: string | number;
  rutas: string | number;
  competencias: string | number;
  guias: string | number;
}

interface FilaDependenciasMunicipio {
  parroquias: string | number;
  competencias: string | number;
  guias: string | number;
  rutas: string | number;
}

const ORDEN_ESTADOS_SQL: Record<SortEstado, string> = {
  nombre: 'e.nombre_estado',
  totalMunicipios: 'COUNT(DISTINCT m.id_municipio)',
  id: 'e.id_estado',
};

const ORDEN_MUNICIPIOS_SQL: Record<SortMunicipio, string> = {
  nombre: 'm.nombre_municipio',
  estado: 'e.nombre_estado',
  totalParroquias: 'COUNT(DISTINCT p.id_parroquia)',
  id: 'm.id_municipio',
};

const ORDEN_PARROQUIAS_SQL: Record<SortParroquia, string> = {
  nombre: 'p.nombre_parroquia',
  municipio: 'm.nombre_municipio',
  estado: 'e.nombre_estado',
  totalHitos: 'COUNT(h.id_hito)',
  id: 'p.id_parroquia',
};

/**
 * Servicio de gestión de la división político-territorial jerárquica (`Estado → Municipio → Parroquia`).
 */
@Injectable()
export class TerritorioService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  // =========================================================================
  // ESTADOS
  // =========================================================================

  async listarEstados(consulta: ConsultarEstadosDto): Promise<ResultadoPaginado<EstadoResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortEstado = consulta.sortBy ?? 'nombre';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const params: unknown[] = [];
    let whereSql = '';
    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      whereSql = `WHERE e.nombre_estado ILIKE $1`;
    }

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM estado e ${whereSql}`,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_ESTADOS_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaEstado[]>(
      `
        SELECT e.id_estado, e.nombre_estado,
               COUNT(DISTINCT m.id_municipio) AS total_municipios,
               COUNT(DISTINCT p.id_parroquia) AS total_parroquias,
               COUNT(DISTINCT h.id_hito) AS total_hitos
        FROM estado e
        LEFT JOIN municipio m ON m.id_estado = e.id_estado
        LEFT JOIN parroquia p ON p.id_municipio = m.id_municipio
        LEFT JOIN hito h ON h.id_parroquia = p.id_parroquia
        ${whereSql}
        GROUP BY e.id_estado, e.nombre_estado
        ORDER BY ${columnaOrden} ${order}, e.id_estado ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearEstado(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async obtenerEstado(id: number): Promise<EstadoResumen> {
    const filas = await this.dataSource.query<FilaEstado[]>(
      `
        SELECT e.id_estado, e.nombre_estado,
               COUNT(DISTINCT m.id_municipio) AS total_municipios,
               COUNT(DISTINCT p.id_parroquia) AS total_parroquias,
               COUNT(DISTINCT h.id_hito) AS total_hitos
        FROM estado e
        LEFT JOIN municipio m ON m.id_estado = e.id_estado
        LEFT JOIN parroquia p ON p.id_municipio = m.id_municipio
        LEFT JOIN hito h ON h.id_parroquia = p.id_parroquia
        WHERE e.id_estado = $1
        GROUP BY e.id_estado, e.nombre_estado
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el estado especificado.');
    }

    return this.mapearEstado(filas[0]);
  }

  async crearEstado(dto: CrearEstadoDto): Promise<EstadoCreado> {
    const nombreEstado = dto.nombre.trim();
    const municipiosLimpios = dto.municipiosIniciales.map((m) => m.trim()).filter(Boolean);

    if (municipiosLimpios.length === 0) {
      throw new BadRequestException(
        'RR-01: Todo estado debe registrarse con al menos un municipio inicial.',
      );
    }

    const vistos = new Set<string>();
    for (const mun of municipiosLimpios) {
      const clave = mun.toLowerCase();
      if (vistos.has(clave)) {
        throw new BadRequestException(
          `El municipio inicial "${mun}" está duplicado dentro de la solicitud.`,
        );
      }
      vistos.add(clave);
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const estadosInsertados = await manager.query<{ id_estado: string | number; nombre_estado: string }[]>(
          `INSERT INTO estado (nombre_estado) VALUES ($1) RETURNING id_estado, nombre_estado`,
          [nombreEstado],
        );
        const estadoId = Number(estadosInsertados[0].id_estado);
        const municipiosCreados: MunicipioBasico[] = [];

        for (const nombreMunicipio of municipiosLimpios) {
          const munInsertados = await manager.query<
            { id_municipio: string | number; id_estado: string | number; nombre_municipio: string }[]
          >(
            `
              INSERT INTO municipio (id_estado, nombre_municipio)
              VALUES ($1, $2)
              RETURNING id_municipio, id_estado, nombre_municipio
            `,
            [estadoId, nombreMunicipio],
          );
          municipiosCreados.push({
            id: Number(munInsertados[0].id_municipio),
            idEstado: Number(munInsertados[0].id_estado),
            nombre: munInsertados[0].nombre_municipio,
          });
        }

        return {
          id: estadoId,
          nombre: estadosInsertados[0].nombre_estado,
          totalMunicipios: municipiosCreados.length,
          totalParroquias: 0,
          totalHitos: 0,
          municipiosCreados,
        };
      });
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(`Ya existe un estado con el nombre "${nombreEstado}".`);
      }
      throw error;
    }
  }

  async actualizarEstado(id: number, dto: ActualizarEstadoDto): Promise<EstadoResumen> {
    await this.asegurarEstadoExiste(id);
    const nombre = dto.nombre.trim();

    try {
      await this.dataSource.query(`UPDATE estado SET nombre_estado = $1 WHERE id_estado = $2`, [
        nombre,
        id,
      ]);
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(`Ya existe un estado con el nombre "${nombre}".`);
      }
      throw error;
    }

    return this.obtenerEstado(id);
  }

  async eliminarEstado(id: number): Promise<MensajeEliminacion> {
    await this.asegurarEstadoExiste(id);

    const deps = await this.dataSource.query<FilaDependenciasEstado[]>(
      `
        SELECT
          (SELECT COUNT(*) FROM hito h
             INNER JOIN parroquia p ON p.id_parroquia = h.id_parroquia
             INNER JOIN municipio m ON m.id_municipio = p.id_municipio
            WHERE m.id_estado = $1) AS hitos,
          (SELECT COUNT(*) FROM ruta_turistica r
             INNER JOIN municipio m ON m.id_municipio = r.id_municipio
            WHERE m.id_estado = $1) AS rutas,
          (SELECT COUNT(*) FROM competencia c
             INNER JOIN municipio m ON m.id_municipio = c.id_municipio
            WHERE m.id_estado = $1) AS competencias,
          (SELECT COUNT(*) FROM trabaja t
             INNER JOIN municipio m ON m.id_municipio = t.id_municipio
            WHERE m.id_estado = $1) AS guias
      `,
      [id],
    );

    const fila = deps[0];
    const motivos: string[] = [];
    if (Number(fila?.hitos ?? 0) > 0) motivos.push('hitos patrimoniales');
    if (Number(fila?.rutas ?? 0) > 0) motivos.push('rutas turísticas');
    if (Number(fila?.competencias ?? 0) > 0) motivos.push('competencias de entes públicos');
    if (Number(fila?.guias ?? 0) > 0) motivos.push('zonas asignadas a guías');

    if (motivos.length > 0) {
      throw new ConflictException(
        `No se puede eliminar el estado porque posee ${motivos.join(', ')} asociados.`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.query(
        `
          DELETE FROM parroquia
          WHERE id_municipio IN (SELECT id_municipio FROM municipio WHERE id_estado = $1)
        `,
        [id],
      );
      await manager.query(`DELETE FROM municipio WHERE id_estado = $1`, [id]);
      await manager.query(`DELETE FROM estado WHERE id_estado = $1`, [id]);
    });

    return { mensaje: 'Estado eliminado correctamente.', id };
  }

  // =========================================================================
  // MUNICIPIOS
  // =========================================================================

  async listarMunicipios(
    consulta: ConsultarMunicipiosDto,
  ): Promise<ResultadoPaginado<MunicipioResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortMunicipio = consulta.sortBy ?? 'nombre';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`m.id_estado = $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`(m.nombre_municipio ILIKE $${idx} OR e.nombre_estado ILIKE $${idx})`);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM municipio m
        INNER JOIN estado e ON e.id_estado = m.id_estado
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_MUNICIPIOS_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaMunicipio[]>(
      `
        SELECT m.id_municipio, m.id_estado, e.nombre_estado, m.nombre_municipio,
               COUNT(DISTINCT p.id_parroquia) AS total_parroquias,
               COUNT(DISTINCT h.id_hito) AS total_hitos,
               (SELECT COUNT(*) FROM municipio m2
                 WHERE LOWER(m2.nombre_municipio) = LOWER(m.nombre_municipio)) AS ocurrencias_nombre
        FROM municipio m
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN parroquia p ON p.id_municipio = m.id_municipio
        LEFT JOIN hito h ON h.id_parroquia = p.id_parroquia
        ${whereSql}
        GROUP BY m.id_municipio, m.id_estado, e.nombre_estado, m.nombre_municipio
        ORDER BY ${columnaOrden} ${order}, m.id_municipio ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearMunicipio(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async listarMunicipiosPorEstado(
    idEstado: number,
    consulta: ConsultarMunicipiosDto,
  ): Promise<ResultadoPaginado<MunicipioResumen>> {
    await this.asegurarEstadoExiste(idEstado);
    return this.listarMunicipios({ ...consulta, idEstado });
  }

  async obtenerMunicipio(id: number): Promise<MunicipioResumen> {
    const filas = await this.dataSource.query<FilaMunicipio[]>(
      `
        SELECT m.id_municipio, m.id_estado, e.nombre_estado, m.nombre_municipio,
               COUNT(DISTINCT p.id_parroquia) AS total_parroquias,
               COUNT(DISTINCT h.id_hito) AS total_hitos,
               (SELECT COUNT(*) FROM municipio m2
                 WHERE LOWER(m2.nombre_municipio) = LOWER(m.nombre_municipio)) AS ocurrencias_nombre
        FROM municipio m
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN parroquia p ON p.id_municipio = m.id_municipio
        LEFT JOIN hito h ON h.id_parroquia = p.id_parroquia
        WHERE m.id_municipio = $1
        GROUP BY m.id_municipio, m.id_estado, e.nombre_estado, m.nombre_municipio
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el municipio especificado.');
    }

    return this.mapearMunicipio(filas[0]);
  }

  async crearMunicipio(dto: CrearMunicipioDto): Promise<MunicipioResumen> {
    await this.asegurarEstadoExiste(dto.idEstado);
    const nombre = dto.nombre.trim();

    try {
      const filas = await this.dataSource.query<{ id_municipio: string | number }[]>(
        `
          INSERT INTO municipio (id_estado, nombre_municipio)
          VALUES ($1, $2)
          RETURNING id_municipio
        `,
        [dto.idEstado, nombre],
      );
      return this.obtenerMunicipio(Number(filas[0].id_municipio));
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          `Ya existe un municipio con el nombre "${nombre}" en ese estado.`,
        );
      }
      throw error;
    }
  }

  async actualizarMunicipio(id: number, dto: ActualizarMunicipioDto): Promise<MunicipioResumen> {
    const actual = await this.obtenerMunicipio(id);
    const nuevoIdEstado = dto.idEstado ?? actual.idEstado;
    const nuevoNombre = dto.nombre !== undefined ? dto.nombre.trim() : actual.nombre;

    if (nuevoIdEstado !== actual.idEstado) {
      await this.asegurarEstadoExiste(nuevoIdEstado);
      const totalEnOrigen = await this.contarMunicipiosEnEstado(actual.idEstado);
      if (totalEnOrigen <= 1) {
        throw new ConflictException(
          'RR-01: No se puede mover el único municipio del estado; todo estado debe tener al menos un municipio.',
        );
      }
    }

    try {
      await this.dataSource.query(
        `UPDATE municipio SET id_estado = $1, nombre_municipio = $2 WHERE id_municipio = $3`,
        [nuevoIdEstado, nuevoNombre, id],
      );
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          `Ya existe un municipio con el nombre "${nuevoNombre}" en el estado destino.`,
        );
      }
      throw error;
    }

    return this.obtenerMunicipio(id);
  }

  async eliminarMunicipio(id: number): Promise<MensajeEliminacion> {
    const actual = await this.obtenerMunicipio(id);
    const totalEnEstado = await this.contarMunicipiosEnEstado(actual.idEstado);

    if (totalEnEstado <= 1) {
      throw new ConflictException(
        'RR-01: No se puede eliminar el único municipio del estado; todo estado debe tener al menos un municipio.',
      );
    }

    const deps = await this.dataSource.query<FilaDependenciasMunicipio[]>(
      `
        SELECT
          (SELECT COUNT(*) FROM parroquia WHERE id_municipio = $1) AS parroquias,
          (SELECT COUNT(*) FROM competencia WHERE id_municipio = $1) AS competencias,
          (SELECT COUNT(*) FROM trabaja WHERE id_municipio = $1) AS guias,
          (SELECT COUNT(*) FROM ruta_turistica WHERE id_municipio = $1) AS rutas
      `,
      [id],
    );

    const fila = deps[0];
    const motivos: string[] = [];
    if (Number(fila?.parroquias ?? 0) > 0) motivos.push('parroquias');
    if (Number(fila?.competencias ?? 0) > 0) motivos.push('competencias de entes públicos');
    if (Number(fila?.guias ?? 0) > 0) motivos.push('zonas asignadas a guías');
    if (Number(fila?.rutas ?? 0) > 0) motivos.push('rutas turísticas');

    if (motivos.length > 0) {
      throw new ConflictException(
        `No se puede eliminar el municipio porque tiene ${motivos.join(', ')} asociados.`,
      );
    }

    await this.dataSource.query(`DELETE FROM municipio WHERE id_municipio = $1`, [id]);
    return { mensaje: 'Municipio eliminado correctamente.', id };
  }

  // =========================================================================
  // PARROQUIAS
  // =========================================================================

  async listarParroquias(
    consulta: ConsultarParroquiasDto,
  ): Promise<ResultadoPaginado<ParroquiaResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortParroquia = consulta.sortBy ?? 'nombre';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`p.id_municipio = $${params.length}`);
    }

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`m.id_estado = $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(
        `(p.nombre_parroquia ILIKE $${idx} OR m.nombre_municipio ILIKE $${idx} OR e.nombre_estado ILIKE $${idx})`,
      );
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM parroquia p
        INNER JOIN municipio m ON m.id_municipio = p.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_PARROQUIAS_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaParroquia[]>(
      `
        SELECT p.id_parroquia, p.id_municipio, m.nombre_municipio,
               m.id_estado, e.nombre_estado, p.nombre_parroquia,
               COUNT(h.id_hito) AS total_hitos,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'disponible') AS disponibles,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'en restauración') AS en_restauracion,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'clausurado temporalmente') AS clausurados,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'cerrado permanentemente') AS cerrados,
               (SELECT COUNT(*) FROM parroquia p2
                 WHERE LOWER(p2.nombre_parroquia) = LOWER(p.nombre_parroquia)) AS ocurrencias_nombre
        FROM parroquia p
        INNER JOIN municipio m ON m.id_municipio = p.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN hito h ON h.id_parroquia = p.id_parroquia
        ${whereSql}
        GROUP BY p.id_parroquia, p.id_municipio, m.nombre_municipio,
                 m.id_estado, e.nombre_estado, p.nombre_parroquia
        ORDER BY ${columnaOrden} ${order}, p.id_parroquia ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearParroquia(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async listarParroquiasPorMunicipio(
    idMunicipio: number,
    consulta: ConsultarParroquiasDto,
  ): Promise<ResultadoPaginado<ParroquiaResumen>> {
    await this.asegurarMunicipioExiste(idMunicipio);
    return this.listarParroquias({ ...consulta, idMunicipio });
  }

  async obtenerParroquia(id: number): Promise<ParroquiaResumen> {
    const filas = await this.dataSource.query<FilaParroquia[]>(
      `
        SELECT p.id_parroquia, p.id_municipio, m.nombre_municipio,
               m.id_estado, e.nombre_estado, p.nombre_parroquia,
               COUNT(h.id_hito) AS total_hitos,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'disponible') AS disponibles,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'en restauración') AS en_restauracion,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'clausurado temporalmente') AS clausurados,
               COUNT(h.id_hito) FILTER (WHERE h.estado_operativo = 'cerrado permanentemente') AS cerrados,
               (SELECT COUNT(*) FROM parroquia p2
                 WHERE LOWER(p2.nombre_parroquia) = LOWER(p.nombre_parroquia)) AS ocurrencias_nombre
        FROM parroquia p
        INNER JOIN municipio m ON m.id_municipio = p.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN hito h ON h.id_parroquia = p.id_parroquia
        WHERE p.id_parroquia = $1
        GROUP BY p.id_parroquia, p.id_municipio, m.nombre_municipio,
                 m.id_estado, e.nombre_estado, p.nombre_parroquia
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la parroquia especificada.');
    }

    return this.mapearParroquia(filas[0]);
  }

  async crearParroquia(dto: CrearParroquiaDto): Promise<ParroquiaResumen> {
    await this.asegurarMunicipioExiste(dto.idMunicipio);
    const nombre = dto.nombre.trim();

    try {
      const filas = await this.dataSource.query<{ id_parroquia: string | number }[]>(
        `
          INSERT INTO parroquia (id_municipio, nombre_parroquia)
          VALUES ($1, $2)
          RETURNING id_parroquia
        `,
        [dto.idMunicipio, nombre],
      );
      return this.obtenerParroquia(Number(filas[0].id_parroquia));
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          `Ya existe una parroquia con el nombre "${nombre}" en ese municipio.`,
        );
      }
      throw error;
    }
  }

  async actualizarParroquia(id: number, dto: ActualizarParroquiaDto): Promise<ParroquiaResumen> {
    const actual = await this.obtenerParroquia(id);
    const nuevoIdMunicipio = dto.idMunicipio ?? actual.idMunicipio;
    const nuevoNombre = dto.nombre !== undefined ? dto.nombre.trim() : actual.nombre;

    if (nuevoIdMunicipio !== actual.idMunicipio) {
      await this.asegurarMunicipioExiste(nuevoIdMunicipio);
    }

    try {
      await this.dataSource.query(
        `UPDATE parroquia SET id_municipio = $1, nombre_parroquia = $2 WHERE id_parroquia = $3`,
        [nuevoIdMunicipio, nuevoNombre, id],
      );
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          `Ya existe una parroquia con el nombre "${nuevoNombre}" en el municipio destino.`,
        );
      }
      throw error;
    }

    return this.obtenerParroquia(id);
  }

  async eliminarParroquia(id: number): Promise<MensajeEliminacion> {
    await this.asegurarParroquiaExiste(id);

    const hitos = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM hito WHERE id_parroquia = $1`,
      [id],
    );

    if (Number(hitos[0]?.total ?? 0) > 0) {
      throw new ConflictException(
        'No se puede eliminar la parroquia porque tiene hitos patrimoniales asociados.',
      );
    }

    await this.dataSource.query(`DELETE FROM parroquia WHERE id_parroquia = $1`, [id]);
    return { mensaje: 'Parroquia eliminada correctamente.', id };
  }

  // =========================================================================
  // UTILIDADES PRIVADAS
  // =========================================================================

  private async asegurarEstadoExiste(idEstado: number): Promise<void> {
    const filas = await this.dataSource.query<{ id_estado: string | number }[]>(
      `SELECT id_estado FROM estado WHERE id_estado = $1 LIMIT 1`,
      [idEstado],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el estado especificado.');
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

  private async asegurarParroquiaExiste(idParroquia: number): Promise<void> {
    const filas = await this.dataSource.query<{ id_parroquia: string | number }[]>(
      `SELECT id_parroquia FROM parroquia WHERE id_parroquia = $1 LIMIT 1`,
      [idParroquia],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la parroquia especificada.');
    }
  }

  private async contarMunicipiosEnEstado(idEstado: number): Promise<number> {
    const filas = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM municipio WHERE id_estado = $1`,
      [idEstado],
    );
    return Number(filas[0]?.total ?? 0);
  }

  private mapearEstado(fila: FilaEstado): EstadoResumen {
    return {
      id: Number(fila.id_estado),
      nombre: fila.nombre_estado,
      totalMunicipios: Number(fila.total_municipios ?? 0),
      totalParroquias: Number(fila.total_parroquias ?? 0),
      totalHitos: Number(fila.total_hitos ?? 0),
    };
  }

  private mapearMunicipio(fila: FilaMunicipio): MunicipioResumen {
    return {
      id: Number(fila.id_municipio),
      idEstado: Number(fila.id_estado),
      nombreEstado: fila.nombre_estado,
      nombre: fila.nombre_municipio,
      totalParroquias: Number(fila.total_parroquias ?? 0),
      totalHitos: Number(fila.total_hitos ?? 0),
      ocurrenciasNombre: Number(fila.ocurrencias_nombre ?? 1),
    };
  }

  private mapearParroquia(fila: FilaParroquia): ParroquiaResumen {
    const totalHitos = Number(fila.total_hitos ?? 0);
    return {
      id: Number(fila.id_parroquia),
      idMunicipio: Number(fila.id_municipio),
      nombreMunicipio: fila.nombre_municipio,
      idEstado: Number(fila.id_estado),
      nombreEstado: fila.nombre_estado,
      nombre: fila.nombre_parroquia,
      totalHitos,
      resumenHitos: {
        total: totalHitos,
        disponibles: Number(fila.disponibles ?? 0),
        enRestauracion: Number(fila.en_restauracion ?? 0),
        clausurados: Number(fila.clausurados ?? 0),
        cerrados: Number(fila.cerrados ?? 0),
      },
      ocurrenciasNombre: Number(fila.ocurrencias_nombre ?? 1),
    };
  }
}
