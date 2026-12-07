import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { paginar } from '../../common/dto/paginacion.dto.js';
import { CambiosViaDto, ConsultaViasDto } from './vias.dto.js';

const columnas = `v.id_infraestructura_fisica::float8 AS id, v.codigo_via AS codigo,
  v.tipo_via AS tipo, v.estado_via AS estado, v.condicion_terreno AS terreno,
  v.desnivel::float8 AS desnivel, ARRAY(SELECT modo_permitido FROM infraestructura_modo
  WHERE id_infraestructura_fisica = v.id_infraestructura_fisica ORDER BY modo_permitido) AS modos`;
const recorrido = `FROM se_despliega s JOIN ruta_turistica r USING (id_ruta_turistica)
  JOIN municipio m USING (id_municipio)`;

export interface Via {
  id: number;
  codigo: string;
  tipo: string;
  estado: string;
  terreno: string | null;
  desnivel: number | null;
  modos: string[];
}

@Injectable()
export class ViasService {
  constructor(@Inject(DataSource) private readonly db: DataSource) {}

  async listar(q: ConsultaViasDto) {
    const valores = [
      q.q || null,
      q.tipo ?? null,
      q.estado ?? null,
      q.modo ?? null,
      q.ruta ?? null,
      q.municipio ?? null,
    ];
    const desde = `FROM infraestructura_fisica v WHERE
      ($1::text IS NULL OR v.codigo_via ILIKE '%' || $1 || '%' OR v.condicion_terreno ILIKE '%' || $1 || '%')
      AND ($2::text IS NULL OR v.tipo_via=$2) AND ($3::text IS NULL OR v.estado_via=$3)
      AND ($4::text IS NULL OR EXISTS (SELECT 1 FROM infraestructura_modo im
        WHERE im.id_infraestructura_fisica=v.id_infraestructura_fisica AND im.modo_permitido=$4))
      AND (($5::numeric IS NULL AND $6::numeric IS NULL) OR EXISTS (SELECT 1 ${recorrido}
        WHERE s.id_infraestructura_fisica=v.id_infraestructura_fisica
        AND ($5 IS NULL OR r.id_ruta_turistica=$5) AND ($6 IS NULL OR r.id_municipio=$6)))`;
    const sortBy = q.sortBy ?? 'codigo';
    // Los identificadores SQL solo pueden proceder de esta lista.
    const orden =
      new Map(
        Object.entries({
          codigo: 'v.codigo_via',
          tipo: 'v.tipo_via',
          estado: 'v.estado_via',
          terreno: 'v.condicion_terreno',
          desnivel: 'v.desnivel',
        }),
      ).get(sortBy) ?? 'v.codigo_via';
    const [conteo] = await this.db.query<{ total: number }[]>(
      `SELECT count(*)::int AS total ${desde}`,
      valores,
    );
    const filas = await this.db.query<Via[]>(
      `SELECT ${columnas} ${desde}
      ORDER BY ${orden} ${q.order === 'DESC' ? 'DESC' : 'ASC'} NULLS LAST, v.id_infraestructura_fisica
      LIMIT $7 OFFSET $8`,
      [...valores, q.limit, (q.page - 1) * q.limit],
    );
    return paginar(filas, conteo.total, { ...q, sortBy });
  }

  catalogo() {
    return this.db.query<
      { id: number; nombre: string; municipio: number; nombreMunicipio: string }[]
    >(
      `SELECT DISTINCT r.id_ruta_turistica::float8 AS id,r.nombre_recorrido AS nombre,
       m.id_municipio::float8 AS municipio,m.nombre_municipio AS "nombreMunicipio" ${recorrido} ORDER BY nombre, id`,
    );
  }

  async detalle(id: number, manager = this.db.manager) {
    const [via] = await manager.query<Via[]>(
      `SELECT ${columnas} FROM infraestructura_fisica v WHERE v.id_infraestructura_fisica=$1`,
      [id],
    );
    if (!via) throw new NotFoundException('La vía ya no existe.');
    const rutas = await manager.query<{ nombre: string; municipio: string }[]>(
      `SELECT r.nombre_recorrido AS nombre,m.nombre_municipio AS municipio ${recorrido} WHERE s.id_infraestructura_fisica=$1 ORDER BY nombre, municipio`,
      [id],
    );
    return { ...via, rutas };
  }

  async guardar(dto: CambiosViaDto, id?: number) {
    try {
      return await this.db.transaction(async (manager) => {
        let clave: number;
        if (id === undefined) {
          if (!dto.codigo || !dto.tipo || !dto.modos?.length)
            throw new BadRequestException('Indica el código, el tipo y al menos un modo.');
          const [fila] = await manager.query<{ id: number }[]>(
            `INSERT INTO infraestructura_fisica
            (codigo_via,tipo_via,estado_via,condicion_terreno,desnivel) VALUES ($1,$2,$3,$4,$5)
            RETURNING id_infraestructura_fisica::float8 AS id`,
            [
              dto.codigo,
              dto.tipo,
              dto.estado ?? 'abierta',
              dto.terreno || null,
              dto.desnivel ?? null,
            ],
          );
          clave = fila.id;
        } else {
          const [fila] = await manager.query(
            `SELECT 1 FROM infraestructura_fisica WHERE id_infraestructura_fisica=$1 FOR UPDATE`,
            [id],
          );
          if (!fila) throw new NotFoundException('La vía ya no existe.');
          const actual = await this.detalle(id, manager);
          await manager.query(
            `UPDATE infraestructura_fisica SET codigo_via=$2,tipo_via=$3,estado_via=$4,
            condicion_terreno=$5,desnivel=$6 WHERE id_infraestructura_fisica=$1`,
            [
              id,
              dto.codigo ?? actual.codigo,
              dto.tipo ?? actual.tipo,
              dto.estado ?? actual.estado,
              dto.terreno === undefined ? actual.terreno : dto.terreno || null,
              dto.desnivel === undefined ? actual.desnivel : dto.desnivel,
            ],
          );
          clave = id;
        }
        if (dto.modos) await this.guardarModos(manager, clave, dto.modos);
        return this.detalle(clave, manager);
      });
    } catch (err) {
      if (
        err instanceof QueryFailedError &&
        err.driverError.constraint === 'uq_infraestructura_fisica_clave'
      )
        throw new ConflictException('Ya existe una vía con ese código.');
      throw err;
    }
  }

  private async guardarModos(manager: EntityManager, id: number, modos: string[]) {
    await manager.query(
      `INSERT INTO infraestructura_modo (id_infraestructura_fisica,modo_permitido)
      SELECT $1, unnest($2::text[]) ON CONFLICT (id_infraestructura_fisica,modo_permitido) DO NOTHING`,
      [id, modos],
    );
    await manager.query(
      `DELETE FROM infraestructura_modo WHERE id_infraestructura_fisica=$1 AND NOT (modo_permitido=ANY($2::text[]))`,
      [id, modos],
    );
  }

  async eliminar(id: number) {
    try {
      const [, total] = await this.db.query(
        'DELETE FROM infraestructura_fisica WHERE id_infraestructura_fisica=$1',
        [id],
      );
      if (!total) throw new NotFoundException('La vía ya no existe.');
      return { mensaje: 'Vía eliminada.' };
    } catch (err) {
      if (err instanceof QueryFailedError && err.driverError.code === '23503')
        throw new ConflictException(
          'La vía está asociada a una ruta, parada o reporte y no puede eliminarse.',
        );
      throw err;
    }
  }
}
