import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { obtenerConstraintPg } from '../../../common/utils/postgres-error.util.js';
import {
  COLUMNAS_PUNTO,
  type ActualizarPuntoDto,
  type ConsultarPuntosDto,
  type CrearPuntoDto,
} from '../dto/punto-anclaje.dto.js';
import type {
  ConsultaProximidadDto,
  PuntoAnclaje,
  PuntoCercano,
} from '../dto/consulta-proximidad.dto.js';

const CAMPOS = Object.entries(COLUMNAS_PUNTO).filter(([clave]) => clave !== 'id') as [
  keyof CrearPuntoDto,
  string,
][];
const PROYECCION = Object.entries(COLUMNAS_PUNTO)
  .map(
    ([clave, columna]) =>
      `p.${columna}${clave === 'recursoTridimensional' ? '' : '::float8'} AS "${clave}"`,
  )
  .concat('h.nombre_hito AS "nombreHito"')
  .join(', ');
const UNION_HITO = 'JOIN hito h ON h.id_hito = p.id_hito';
const TABLAS = `FROM punto_geoespacial p ${UNION_HITO}`;

@Injectable()
export class RealidadAumentadaService {
  constructor(@Inject(DataSource) private readonly bd: DataSource) {}

  async listar(dto: ConsultarPuntosDto): Promise<ResultadoPaginado<PuntoAnclaje>> {
    if (dto.radioMin !== undefined && dto.radioMax !== undefined && dto.radioMin > dto.radioMax) {
      throw new BadRequestException('El radio mínimo debe ser menor o igual al máximo.');
    }
    const { page, limit, order, sortBy = 'id' } = dto;
    const columna = sortBy === 'nombreHito' ? 'h.nombre_hito' : `p.${COLUMNAS_PUNTO[sortBy]}`;
    const direccion = order === 'DESC' ? 'DESC' : 'ASC';
    const condiciones = `WHERE ($1::numeric IS NULL OR p.id_hito = $1)
      AND ($2::text IS NULL OR strpos(lower(p.recurso_tridimensional), lower($2)) > 0)
      AND ($3::numeric IS NULL OR p.radio_efectivo >= $3)
      AND ($4::numeric IS NULL OR p.radio_efectivo <= $4)
      AND ($5::text IS NULL OR strpos(lower(h.nombre_hito), lower($5)) > 0
           OR strpos(lower(p.recurso_tridimensional), lower($5)) > 0)`;
    const parametros = [dto.idHito, dto.recurso?.trim(), dto.radioMin, dto.radioMax, dto.q];
    return this.bd.transaction('REPEATABLE READ', async (gestor) => {
      const [conteo] = await gestor.query<{ total: number }[]>(
        `SELECT COUNT(*)::float8 AS total ${TABLAS} ${condiciones}`,
        parametros,
      );
      const puntos = await gestor.query<PuntoAnclaje[]>(
        `SELECT ${PROYECCION} ${TABLAS} ${condiciones}
         ORDER BY ${columna} ${direccion}, p.id_punto_geoespacial ASC LIMIT $6 OFFSET $7`,
        [...parametros, limit, (page - 1) * limit],
      );
      return paginar(puntos, conteo.total, { page, limit, order, sortBy });
    });
  }

  async obtener(id: number): Promise<PuntoAnclaje> {
    const [punto] = await this.bd.query<PuntoAnclaje[]>(
      `SELECT ${PROYECCION} ${TABLAS} WHERE p.id_punto_geoespacial = $1`,
      [id],
    );
    if (!punto) throw new NotFoundException('Punto de anclaje inexistente.');
    return punto;
  }

  private async guardar(operacion: string, parametros: unknown[]): Promise<PuntoAnclaje> {
    try {
      const [punto] = await this.bd.query<PuntoAnclaje[]>(
        `WITH guardado AS (${operacion} RETURNING *) SELECT ${PROYECCION} FROM guardado p ${UNION_HITO}`,
        parametros,
      );
      if (!punto) throw new NotFoundException('Punto de anclaje inexistente.');
      return punto;
    } catch (error) {
      switch (obtenerConstraintPg(error)) {
        case 'fk_punto_geoespacial_hito':
          throw new NotFoundException('El hito seleccionado no existe.');
        case 'uq_punto_geoespacial_clave':
          throw new ConflictException('El hito ya tiene un anclaje en esa posición y altitud.');
        default:
          throw error;
      }
    }
  }

  crear(dto: CrearPuntoDto): Promise<PuntoAnclaje> {
    const columnas = CAMPOS.map(([, columna]) => columna).join(', ');
    const valores = CAMPOS.map((_, indice) => `$${indice + 1}`).join(', ');
    return this.guardar(
      `INSERT INTO punto_geoespacial (${columnas}) VALUES (${valores})`,
      CAMPOS.map(([clave]) => dto[clave]),
    );
  }

  actualizar(id: number, dto: ActualizarPuntoDto): Promise<PuntoAnclaje> {
    const cambios = CAMPOS.filter(([clave]) => dto[clave] !== undefined);
    if (!cambios.length) throw new BadRequestException('Indique algún campo para actualizar.');
    const asignaciones = cambios
      .map(([, columna], indice) => `${columna} = $${indice + 2}`)
      .join(', ');
    return this.guardar(
      `UPDATE punto_geoespacial SET ${asignaciones} WHERE id_punto_geoespacial = $1`,
      [id, ...cambios.map(([clave]) => dto[clave])],
    );
  }

  async eliminar(id: number): Promise<void> {
    const filas = await this.bd.query<{ id: string }[]>(
      `WITH eliminado AS (DELETE FROM punto_geoespacial WHERE id_punto_geoespacial = $1
        RETURNING id_punto_geoespacial AS id) SELECT id FROM eliminado`,
      [id],
    );
    if (!filas.length) throw new NotFoundException('Punto de anclaje inexistente.');
  }

  proximidad(origen: ConsultaProximidadDto): Promise<PuntoCercano[]> {
    // El suelo del hito aproxima el suelo del anclaje; ambos extremos se comparan sobre el nivel del mar.
    return this.bd.query<PuntoCercano[]>(
      `WITH terminos AS (
        SELECT ${PROYECCION},
          power(sin(radians(p.latitud - $1::numeric) / 2), 2)
            + cos(radians($1::float8)) * cos(radians(p.latitud))
            * power(sin(radians(p.longitud - $2::numeric) / 2), 2) AS a,
          u.elevacion_sobre_nivel_mar + p.altitud_respecto_suelo - $3::numeric AS vertical
        ${TABLAS}
        JOIN ubicacion_geografica u ON u.id_ubicacion_geografica = h.id_ubicacion_geografica
      ), distancias AS (
        SELECT *, sqrt(power(2 * 6371000 * asin(sqrt(greatest(0, least(1, a)))), 2)
                    + power(vertical::float8, 2)) AS "distanciaMetros"
        FROM terminos
      )
      SELECT ${Object.keys(COLUMNAS_PUNTO)
        .map((clave) => `"${clave}"`)
        .join(', ')},
        "nombreHito", "distanciaMetros" FROM distancias
      WHERE "distanciaMetros" <= "radioEfectivo" ORDER BY "distanciaMetros", id`,
      [origen.latitud, origen.longitud, origen.elevacion],
    );
  }
}
