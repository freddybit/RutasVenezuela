import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type {
  ActualizarResenaDto,
  ConsultarResenasDto,
  CrearResenaDto,
  ModerarResenaDto,
  SortResena,
} from '../dto/resena.dto.js';
import type {
  DestinosElegiblesResena,
  EstadoResena,
  ResenaItem,
} from '../models/resena.model.js';

interface FilaResena {
  id_evaluacion_experiencia: string | number;
  codigo_resenia: string;
  calificacion: string | number;
  indice_seguridad: string | number;
  fecha_emision: Date | string;
  opinion: string | null;
  verificacion: boolean | null;
  estado_resenia: EstadoResena;
  id_visitante: string | number;
  nombre_visitante: string;
  id_hito: string | number | null;
  nombre_hito: string | null;
  id_ruta_turistica: string | number | null;
  nombre_recorrido: string | null;
  ubicacion_destino: string;
}

interface FilaTotal {
  total: string | number;
}

const ORDEN_RESENAS_SQL: Record<SortResena, string> = {
  fechaEmision: 'ee.fecha_emision',
  calificacion: 'ee.calificacion',
  indiceSeguridad: 'ee.indice_seguridad',
  estado: 'ee.estado_resenia',
  id: 'ee.id_evaluacion_experiencia',
};

/**
 * Servicio de Evaluaciones de Experiencia / Reseñas Verificadas (`[REQ-21]`, `[RR-49]`..`[RR-51]`).
 */
@Injectable()
export class ResenasService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async listarResenas(
    consulta: ConsultarResenasDto,
    usuario: UsuarioSesion,
  ): Promise<ResultadoPaginado<ResenaItem>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 20;
    const sortBy: SortResena = consulta.sortBy ?? 'fechaEmision';
    const order = consulta.order ?? 'DESC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    const esModeradorOLectorTotal =
      usuario.rol === Rol.ADMINISTRADOR || usuario.rol === Rol.ENTE_PUBLICO;
    const viendoSoloPropias = usuario.rol === Rol.VISITANTE && consulta.mias === 'true';

    if (viendoSoloPropias) {
      params.push(usuario.id);
      condiciones.push(`ee.id_visitante = $${params.length}`);
      if (consulta.estado) {
        params.push(consulta.estado);
        condiciones.push(`ee.estado_resenia = $${params.length}`);
      }
    } else if (esModeradorOLectorTotal) {
      if (consulta.estado) {
        params.push(consulta.estado);
        condiciones.push(`ee.estado_resenia = $${params.length}`);
      }
    } else {
      condiciones.push(`ee.estado_resenia = 'visible'`);
    }

    if (consulta.tipoDestino === 'hito') {
      condiciones.push(`ee.id_hito IS NOT NULL`);
    } else if (consulta.tipoDestino === 'ruta') {
      condiciones.push(`ee.id_ruta_turistica IS NOT NULL`);
    }

    if (consulta.idHito !== undefined) {
      params.push(consulta.idHito);
      condiciones.push(`ee.id_hito = $${params.length}`);
    }

    if (consulta.idRuta !== undefined) {
      params.push(consulta.idRuta);
      condiciones.push(`ee.id_ruta_turistica = $${params.length}`);
    }

    if (consulta.calificacionMin !== undefined) {
      params.push(consulta.calificacionMin);
      condiciones.push(`ee.calificacion >= $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`
        (ee.codigo_resenia ILIKE $${idx}
         OR COALESCE(ee.opinion, '') ILIKE $${idx}
         OR COALESCE(h.nombre_hito, '') ILIKE $${idx}
         OR COALESCE(rt.nombre_recorrido, '') ILIKE $${idx}
         OR (v.nombres || ' ' || v.apellidos) ILIKE $${idx})
      `);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM evaluacion_experiencia ee
        INNER JOIN visitante v ON v.id_visitante = ee.id_visitante
        LEFT JOIN hito h ON h.id_hito = ee.id_hito
        LEFT JOIN ruta_turistica rt ON rt.id_ruta_turistica = ee.id_ruta_turistica
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_RESENAS_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaResena[]>(
      `
        SELECT ee.id_evaluacion_experiencia,
               ee.codigo_resenia,
               ee.calificacion,
               ee.indice_seguridad,
               ee.fecha_emision,
               ee.opinion,
               ee.verificacion,
               ee.estado_resenia,
               ee.id_visitante,
               (v.nombres || ' ' || v.apellidos) AS nombre_visitante,
               ee.id_hito,
               h.nombre_hito,
               ee.id_ruta_turistica,
               rt.nombre_recorrido,
               COALESCE(
                 mh.nombre_municipio || ', ' || eh.nombre_estado,
                 mr.nombre_municipio || ', ' || er.nombre_estado,
                 'Venezuela'
               ) AS ubicacion_destino
        FROM evaluacion_experiencia ee
        INNER JOIN visitante v ON v.id_visitante = ee.id_visitante
        LEFT JOIN hito h ON h.id_hito = ee.id_hito
        LEFT JOIN parroquia ph ON ph.id_parroquia = h.id_parroquia
        LEFT JOIN municipio mh ON mh.id_municipio = ph.id_municipio
        LEFT JOIN estado eh ON eh.id_estado = mh.id_estado
        LEFT JOIN ruta_turistica rt ON rt.id_ruta_turistica = ee.id_ruta_turistica
        LEFT JOIN municipio mr ON mr.id_municipio = rt.id_municipio
        LEFT JOIN estado er ON er.id_estado = mr.id_estado
        ${whereSql}
        ORDER BY ${columnaOrden} ${order}, ee.id_evaluacion_experiencia DESC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearResena(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async obtenerElegibles(usuario: UsuarioSesion): Promise<DestinosElegiblesResena> {
    if (usuario.rol !== Rol.VISITANTE) {
      return { hitos: [], rutas: [] };
    }

    const [hitosFilas, rutasFilas] = await Promise.all([
      this.dataSource.query<
        { id_hito: string | number; nombre_hito: string; ubicacion: string }[]
      >(
        `
          SELECT h.id_hito,
                 h.nombre_hito,
                 (m.nombre_municipio || ', ' || e.nombre_estado) AS ubicacion
          FROM paso p
          INNER JOIN hito h ON h.id_hito = p.id_hito
          INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
          INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          WHERE p.id_visitante = $1
            AND p.validado = TRUE
            AND NOT EXISTS (
              SELECT 1
              FROM evaluacion_experiencia ee
              WHERE ee.id_visitante = $1 AND ee.id_hito = h.id_hito
            )
          ORDER BY h.nombre_hito ASC
        `,
        [usuario.id],
      ),
      this.dataSource.query<
        { id_ruta_turistica: string | number; nombre_recorrido: string; ubicacion: string }[]
      >(
        `
          SELECT rt.id_ruta_turistica,
                 rt.nombre_recorrido,
                 (m.nombre_municipio || ', ' || e.nombre_estado) AS ubicacion
          FROM recorrido rec
          INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = rec.id_ruta_turistica
          INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          WHERE rec.id_visitante = $1
            AND rec.completado = TRUE
            AND NOT EXISTS (
              SELECT 1
              FROM evaluacion_experiencia ee
              WHERE ee.id_visitante = $1 AND ee.id_ruta_turistica = rt.id_ruta_turistica
            )
          ORDER BY rt.nombre_recorrido ASC
        `,
        [usuario.id],
      ),
    ]);

    return {
      hitos: hitosFilas.map((h) => ({
        id: Number(h.id_hito),
        nombre: h.nombre_hito,
        ubicacion: h.ubicacion,
      })),
      rutas: rutasFilas.map((r) => ({
        id: Number(r.id_ruta_turistica),
        nombre: r.nombre_recorrido,
        ubicacion: r.ubicacion,
      })),
    };
  }

  async crearResena(dto: CrearResenaDto, usuario: UsuarioSesion): Promise<ResenaItem> {
    const tieneHito = dto.idHito !== undefined && dto.idHito !== null;
    const tieneRuta = dto.idRutaTuristica !== undefined && dto.idRutaTuristica !== null;

    if (tieneHito === tieneRuta) {
      throw new BadRequestException(
        '[RR-49] La reseña debe corresponder exactamente a un hito o a una ruta turística.',
      );
    }

    const anio = new Date().getUTCFullYear();

    const idResena = await this.dataSource.transaction(async (manager) => {
      const seqFilas = await manager.query<{ id: string | number }[]>(
        `SELECT nextval('seq_evaluacion_experiencia') AS id`,
      );
      const nuevoId = Number(seqFilas[0].id);
      const codigo = `RES-${anio}-${String(nuevoId).padStart(4, '0')}`;

      await manager.query(
        `
          INSERT INTO evaluacion_experiencia (
            id_evaluacion_experiencia,
            codigo_resenia,
            calificacion,
            indice_seguridad,
            fecha_emision,
            opinion,
            verificacion,
            estado_resenia,
            id_visitante,
            id_hito,
            id_ruta_turistica
          )
          VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, $5, TRUE, 'visible', $6, $7, $8)
        `,
        [
          nuevoId,
          codigo,
          dto.calificacion,
          dto.indiceSeguridad,
          dto.opinion,
          usuario.id,
          tieneHito ? dto.idHito : null,
          tieneRuta ? dto.idRutaTuristica : null,
        ],
      );

      return nuevoId;
    });

    return this.obtenerResenaPorId(idResena);
  }

  async actualizarResena(
    id: number,
    dto: ActualizarResenaDto,
    usuario: UsuarioSesion,
  ): Promise<ResenaItem> {
    const actual = await this.obtenerResenaPorId(id);

    if (actual.idVisitante !== usuario.id) {
      throw new ForbiddenException('Solo el autor original puede editar esta reseña.');
    }

    const sets: string[] = [];
    const params: unknown[] = [];

    if (dto.calificacion !== undefined) {
      params.push(dto.calificacion);
      sets.push(`calificacion = $${params.length}`);
    }
    if (dto.indiceSeguridad !== undefined) {
      params.push(dto.indiceSeguridad);
      sets.push(`indice_seguridad = $${params.length}`);
    }
    if (dto.opinion !== undefined) {
      params.push(dto.opinion);
      sets.push(`opinion = $${params.length}`);
    }

    if (sets.length === 0) {
      return actual;
    }

    params.push(id);
    await this.dataSource.query(
      `UPDATE evaluacion_experiencia SET ${sets.join(', ')} WHERE id_evaluacion_experiencia = $${params.length}`,
      params,
    );

    return this.obtenerResenaPorId(id);
  }

  async moderarResena(id: number, dto: ModerarResenaDto): Promise<ResenaItem> {
    await this.obtenerResenaPorId(id);

    await this.dataSource.query(
      `UPDATE evaluacion_experiencia SET estado_resenia = $1 WHERE id_evaluacion_experiencia = $2`,
      [dto.estadoResenia, id],
    );

    return this.obtenerResenaPorId(id);
  }

  private async obtenerResenaPorId(id: number): Promise<ResenaItem> {
    const filas = await this.dataSource.query<FilaResena[]>(
      `
        SELECT ee.id_evaluacion_experiencia,
               ee.codigo_resenia,
               ee.calificacion,
               ee.indice_seguridad,
               ee.fecha_emision,
               ee.opinion,
               ee.verificacion,
               ee.estado_resenia,
               ee.id_visitante,
               (v.nombres || ' ' || v.apellidos) AS nombre_visitante,
               ee.id_hito,
               h.nombre_hito,
               ee.id_ruta_turistica,
               rt.nombre_recorrido,
               COALESCE(
                 mh.nombre_municipio || ', ' || eh.nombre_estado,
                 mr.nombre_municipio || ', ' || er.nombre_estado,
                 'Venezuela'
               ) AS ubicacion_destino
        FROM evaluacion_experiencia ee
        INNER JOIN visitante v ON v.id_visitante = ee.id_visitante
        LEFT JOIN hito h ON h.id_hito = ee.id_hito
        LEFT JOIN parroquia ph ON ph.id_parroquia = h.id_parroquia
        LEFT JOIN municipio mh ON mh.id_municipio = ph.id_municipio
        LEFT JOIN estado eh ON eh.id_estado = mh.id_estado
        LEFT JOIN ruta_turistica rt ON rt.id_ruta_turistica = ee.id_ruta_turistica
        LEFT JOIN municipio mr ON mr.id_municipio = rt.id_municipio
        LEFT JOIN estado er ON er.id_estado = mr.id_estado
        WHERE ee.id_evaluacion_experiencia = $1
        LIMIT 1
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la evaluación de experiencia especificada.');
    }

    return this.mapearResena(filas[0]);
  }

  private mapearResena(f: FilaResena): ResenaItem {
    return {
      id: Number(f.id_evaluacion_experiencia),
      codigoResenia: f.codigo_resenia,
      calificacion: Number(f.calificacion),
      indiceSeguridad: Number(f.indice_seguridad),
      fechaEmision: new Date(f.fecha_emision).toISOString(),
      opinion: f.opinion ?? '',
      verificacion: Boolean(f.verificacion ?? true),
      estadoResenia: f.estado_resenia,
      idVisitante: Number(f.id_visitante),
      nombreVisitante: f.nombre_visitante,
      tipoDestino: f.id_hito !== null ? 'hito' : 'ruta',
      idHito: f.id_hito !== null ? Number(f.id_hito) : null,
      nombreHito: f.nombre_hito ?? null,
      idRutaTuristica: f.id_ruta_turistica !== null ? Number(f.id_ruta_turistica) : null,
      nombreRecorrido: f.nombre_recorrido ?? null,
      ubicacionDestino: f.ubicacion_destino,
    };
  }
}
