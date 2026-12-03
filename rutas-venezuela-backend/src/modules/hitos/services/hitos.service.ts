import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import { esCodigoPg, obtenerConstraintPg } from '../../../common/utils/postgres-error.util.js';
import type { DiaSemana } from '../../territorio/models/territorio.model.js';
import { HorariosService } from '../../territorio/services/horarios.service.js';
import type {
  ActualizarHitoDto,
  CambiarEstadoHitoDto,
  ConsultarCategoriasHitoDto,
  ConsultarHitosDto,
  ConsultarMismaCoordenadaDto,
  CrearHitoDto,
  HorarioHitoDto,
  SortHito,
  VerificarNombreHitoDto,
} from '../dto/hito.dto.js';
import type {
  CategoriaHitoConteo,
  EstadoOperativoHito,
  HitoCoordenadaItem,
  HitoDetalle,
  HitoResumen,
  HorarioHitoDetalle,
  MensajeEliminacionHito,
  RespuestaCambioEstadoHito,
  RespuestaMismaCoordenada,
  VerificacionNombreHito,
} from '../models/hito.model.js';
import { UbicacionesService } from './ubicaciones.service.js';

interface FilaHito {
  id_hito: string | number;
  nombre_hito: string;
  descripcion: string | null;
  estado_operativo: EstadoOperativoHito;
  libre_acceso: boolean;
  id_parroquia: string | number;
  nombre_parroquia: string;
  id_municipio: string | number;
  nombre_municipio: string;
  id_estado: string | number;
  nombre_estado: string;
  id_ubicacion_geografica: string | number;
  latitud: string | number;
  longitud: string | number;
  elevacion_sobre_nivel_mar: string | number;
  altura_dentro_estructura: string | number;
  categorias: string[] | null;
  en_mi_competencia: boolean;
}

interface FilaHorarioHito {
  id_cuenta_con: string | number;
  id_horario: string | number;
  dia_semana: DiaSemana;
  hora_apertura: string;
  hora_cierre: string;
  dia_especial: boolean;
  fecha: string | null;
}

interface FilaMismaCoordenada {
  id_hito: string | number;
  nombre_hito: string;
  estado_operativo: EstadoOperativoHito;
  nombre_parroquia: string;
  elevacion_sobre_nivel_mar: string | number;
  altura_dentro_estructura: string | number;
}

interface FilaResumenOperativo {
  actividades_activas: string | number;
  total_cronogramas: string | number;
  total_rutas: string | number;
  total_puntos_ra: string | number;
}

interface FilaTotal {
  total: string | number;
}

interface HorarioNormalizado {
  diaSemana: DiaSemana;
  horaApertura: string;
  horaCierre: string;
  diaEspecial: boolean;
  fechaSql: string | null;
}

type EjecutorSql = Pick<EntityManager, 'query'>;

const ESTADOS_QUE_CANCELAN_ACTIVIDADES = new Set<EstadoOperativoHito>([
  'clausurado temporalmente',
  'cerrado permanentemente',
]);

const DIAS_POR_INDICE_UTC: readonly DiaSemana[] = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];

const ORDEN_HITOS_SQL: Record<SortHito, string> = {
  nombre: 'h.nombre_hito',
  parroquia: 'p.nombre_parroquia',
  municipio: 'm.nombre_municipio',
  estado: 'e.nombre_estado',
  estadoOperativo: 'h.estado_operativo',
  elevacion: 'u.elevacion_sobre_nivel_mar',
  id: 'h.id_hito',
};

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

/**
 * Servicio de gestión de hitos patrimoniales, categorías y horarios (`[REQ-02]`, `D-18`, `D-20`).
 */
@Injectable()
export class HitosService {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(UbicacionesService) private readonly ubicacionesService: UbicacionesService,
    @Inject(HorariosService) private readonly horariosService: HorariosService,
  ) {}

  async listarHitos(
    consulta: ConsultarHitosDto,
    usuario: UsuarioSesion,
  ): Promise<ResultadoPaginado<HitoResumen>> {
    if (consulta.competencia === 'mia' && usuario.rol !== Rol.ENTE_PUBLICO) {
      throw new BadRequestException('El filtro competencia=mia solo aplica al rol ente_publico.');
    }

    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortHito = consulta.sortBy ?? 'nombre';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`e.id_estado = $${params.length}`);
    }

    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`m.id_municipio = $${params.length}`);
    }

    if (consulta.idParroquia !== undefined) {
      params.push(consulta.idParroquia);
      condiciones.push(`p.id_parroquia = $${params.length}`);
    }

    if (consulta.estadoOperativo) {
      params.push(consulta.estadoOperativo);
      condiciones.push(`h.estado_operativo = $${params.length}`);
    }

    if (consulta.libreAcceso !== undefined) {
      params.push(consulta.libreAcceso);
      condiciones.push(`h.libre_acceso = $${params.length}`);
    }

    if (consulta.categoria) {
      params.push(consulta.categoria.trim().toLowerCase());
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM hito_categoria hc_f
          WHERE hc_f.id_hito = h.id_hito
            AND hc_f.categoria = $${params.length}
        )
      `);
    }

    if (consulta.competencia === 'mia') {
      params.push(usuario.id);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM competencia c_mia
          WHERE c_mia.id_ente_publico = $${params.length}
            AND c_mia.id_municipio = m.id_municipio
        )
      `);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`(
        h.nombre_hito ILIKE $${idx}
        OR COALESCE(h.descripcion, '') ILIKE $${idx}
        OR p.nombre_parroquia ILIKE $${idx}
        OR m.nombre_municipio ILIKE $${idx}
        OR e.nombre_estado ILIKE $${idx}
        OR EXISTS (
          SELECT 1 FROM hito_categoria hc_q
          WHERE hc_q.id_hito = h.id_hito
            AND hc_q.categoria ILIKE $${idx}
        )
      )`);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM hito h
        JOIN parroquia p ON p.id_parroquia = h.id_parroquia
        JOIN municipio m ON m.id_municipio = p.id_municipio
        JOIN estado e ON e.id_estado = m.id_estado
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const esEnte = usuario.rol === Rol.ENTE_PUBLICO;
    let expresionCompetencia = 'FALSE AS en_mi_competencia';
    const paramsSelect = [...params];
    if (esEnte) {
      paramsSelect.push(usuario.id);
      expresionCompetencia = `EXISTS (
        SELECT 1 FROM competencia comp
        WHERE comp.id_ente_publico = $${paramsSelect.length}
          AND comp.id_municipio = m.id_municipio
      ) AS en_mi_competencia`;
    }

    const columnaOrden = ORDEN_HITOS_SQL[sortBy] ?? ORDEN_HITOS_SQL.nombre;
    const indiceLimit = paramsSelect.length + 1;
    const indiceOffset = paramsSelect.length + 2;

    const filas = await this.dataSource.query<FilaHito[]>(
      `
        SELECT h.id_hito,
               h.nombre_hito,
               h.descripcion,
               h.estado_operativo,
               h.libre_acceso,
               p.id_parroquia,
               p.nombre_parroquia,
               m.id_municipio,
               m.nombre_municipio,
               e.id_estado,
               e.nombre_estado,
               u.id_ubicacion_geografica,
               u.latitud,
               u.longitud,
               u.elevacion_sobre_nivel_mar,
               u.altura_dentro_estructura,
               COALESCE(
                 (
                   SELECT ARRAY_AGG(hc.categoria ORDER BY hc.categoria ASC)
                   FROM hito_categoria hc
                   WHERE hc.id_hito = h.id_hito
                 ),
                 ARRAY[]::text[]
               ) AS categorias,
               ${expresionCompetencia}
        FROM hito h
        JOIN parroquia p ON p.id_parroquia = h.id_parroquia
        JOIN municipio m ON m.id_municipio = p.id_municipio
        JOIN estado e ON e.id_estado = m.id_estado
        JOIN ubicacion_geografica u ON u.id_ubicacion_geografica = h.id_ubicacion_geografica
        ${whereSql}
        ORDER BY ${columnaOrden} ${order}, h.id_hito ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...paramsSelect, limit, offset],
    );

    return paginar(
      filas.map((fila) => this.mapearHitoResumen(fila)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async listarCategorias(consulta: ConsultarCategoriasHitoDto): Promise<{ data: CategoriaHitoConteo[] }> {
    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`e.id_estado = $${params.length}`);
    }

    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`m.id_municipio = $${params.length}`);
    }

    if (consulta.idParroquia !== undefined) {
      params.push(consulta.idParroquia);
      condiciones.push(`p.id_parroquia = $${params.length}`);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filas = await this.dataSource.query<{ categoria: string; total_hitos: string | number }[]>(
      `
        SELECT hc.categoria,
               COUNT(DISTINCT hc.id_hito) AS total_hitos
        FROM hito_categoria hc
        JOIN hito h ON h.id_hito = hc.id_hito
        JOIN parroquia p ON p.id_parroquia = h.id_parroquia
        JOIN municipio m ON m.id_municipio = p.id_municipio
        JOIN estado e ON e.id_estado = m.id_estado
        ${whereSql}
        GROUP BY hc.categoria
        ORDER BY hc.categoria ASC
      `,
      params,
    );

    return {
      data: filas.map((fila) => ({
        categoria: fila.categoria,
        totalHitos: Number(fila.total_hitos ?? 0),
      })),
    };
  }

  async verificarNombre(consulta: VerificarNombreHitoDto): Promise<VerificacionNombreHito> {
    const params: unknown[] = [consulta.idParroquia, consulta.nombre.trim()];
    let filtroExclusion = '';
    if (consulta.excluirIdHito !== undefined) {
      params.push(consulta.excluirIdHito);
      filtroExclusion = `AND h.id_hito <> $${params.length}`;
    }

    const filas = await this.dataSource.query<{ id_hito: string | number; nombre_hito: string }[]>(
      `
        SELECT h.id_hito, h.nombre_hito
        FROM hito h
        WHERE h.id_parroquia = $1
          AND LOWER(BTRIM(h.nombre_hito)) = LOWER(BTRIM($2))
          ${filtroExclusion}
        LIMIT 1
      `,
      params,
    );

    if (filas.length === 0) {
      return { disponible: true, hitoExistente: null };
    }

    return {
      disponible: false,
      hitoExistente: {
        id: Number(filas[0].id_hito),
        nombre: filas[0].nombre_hito,
      },
    };
  }

  async buscarMismaCoordenada(consulta: ConsultarMismaCoordenadaDto): Promise<RespuestaMismaCoordenada> {
    const items = await this.consultarHitosMismaCoordenada(
      consulta.latitud,
      consulta.longitud,
      consulta.excluirIdHito,
    );
    return {
      data: items,
      total: items.length,
    };
  }

  async obtenerHito(
    id: number,
    usuario?: UsuarioSesion,
    ejecutor?: EjecutorSql,
  ): Promise<HitoDetalle> {
    const db = ejecutor ?? this.dataSource;
    const esEnte = usuario?.rol === Rol.ENTE_PUBLICO;
    const params: unknown[] = [id];
    let expresionCompetencia = 'FALSE AS en_mi_competencia';

    if (esEnte && usuario) {
      params.push(usuario.id);
      expresionCompetencia = `EXISTS (
        SELECT 1 FROM competencia comp
        WHERE comp.id_ente_publico = $2
          AND comp.id_municipio = m.id_municipio
      ) AS en_mi_competencia`;
    }

    const filas = await db.query<FilaHito[]>(
      `
        SELECT h.id_hito,
               h.nombre_hito,
               h.descripcion,
               h.estado_operativo,
               h.libre_acceso,
               p.id_parroquia,
               p.nombre_parroquia,
               m.id_municipio,
               m.nombre_municipio,
               e.id_estado,
               e.nombre_estado,
               u.id_ubicacion_geografica,
               u.latitud,
               u.longitud,
               u.elevacion_sobre_nivel_mar,
               u.altura_dentro_estructura,
               COALESCE(
                 (
                   SELECT ARRAY_AGG(hc.categoria ORDER BY hc.categoria ASC)
                   FROM hito_categoria hc
                   WHERE hc.id_hito = h.id_hito
                 ),
                 ARRAY[]::text[]
               ) AS categorias,
               ${expresionCompetencia}
        FROM hito h
        JOIN parroquia p ON p.id_parroquia = h.id_parroquia
        JOIN municipio m ON m.id_municipio = p.id_municipio
        JOIN estado e ON e.id_estado = m.id_estado
        JOIN ubicacion_geografica u ON u.id_ubicacion_geografica = h.id_ubicacion_geografica
        WHERE h.id_hito = $1
      `,
      params,
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el hito patrimonial especificado.');
    }

    const resumen = this.mapearHitoResumen(filas[0]);
    const horarios = await this.obtenerHorariosDeHito(id, db);
    const hitosMismaCoordenada = await this.consultarHitosMismaCoordenada(
      resumen.ubicacion.latitud,
      resumen.ubicacion.longitud,
      id,
      db,
    );
    const resumenOperativo = await this.obtenerResumenOperativo(id, db);

    return {
      ...resumen,
      horarios,
      hitosMismaCoordenada,
      resumenOperativo,
    };
  }

  async crearHito(dto: CrearHitoDto, usuario: UsuarioSesion): Promise<HitoDetalle> {
    const categorias = this.normalizarCategorias(dto.categorias);
    const horarios = this.prepararHorarios(dto.libreAcceso, dto.horarios);
    const nombre = dto.nombre.trim();
    const descripcion = dto.descripcion?.trim() ? dto.descripcion.trim() : null;
    const estadoOperativo: EstadoOperativoHito = dto.estadoOperativo ?? 'disponible';

    return this.dataSource.transaction(async (manager) => {
      await this.asegurarParroquiaExiste(dto.idParroquia, manager);

      const { ubicacion } = await this.ubicacionesService.obtenerOCrear(dto.ubicacion, manager);

      let nuevoId: number;
      try {
        const filasInsert = await manager.query<{ id_hito: string | number }[]>(
          `
            INSERT INTO hito (
              id_parroquia,
              nombre_hito,
              descripcion,
              estado_operativo,
              libre_acceso,
              id_ubicacion_geografica
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id_hito
          `,
          [dto.idParroquia, nombre, descripcion, estadoOperativo, dto.libreAcceso, ubicacion.id],
        );
        nuevoId = Number(filasInsert[0].id_hito);
      } catch (error) {
        this.manejarErrorUnicidadHito(error);
        throw error;
      }

      await this.insertarCategorias(nuevoId, categorias, manager);
      await this.insertarHorariosHito(nuevoId, horarios, manager);

      return this.obtenerHito(nuevoId, usuario, manager);
    });
  }

  async actualizarHito(
    id: number,
    dto: ActualizarHitoDto,
    usuario: UsuarioSesion,
  ): Promise<RespuestaCambioEstadoHito> {
    return this.dataSource.transaction(async (manager) => {
      const actual = await this.obtenerHito(id, usuario, manager);
      const activasAntes = actual.resumenOperativo.actividadesActivas;

      const idParroquiaFinal = dto.idParroquia ?? actual.parroquia.id;
      if (dto.idParroquia !== undefined && dto.idParroquia !== actual.parroquia.id) {
        await this.asegurarParroquiaExiste(dto.idParroquia, manager);
      }

      const nombreFinal = dto.nombre !== undefined ? dto.nombre.trim() : actual.nombre;
      const descripcionFinal =
        dto.descripcion !== undefined
          ? dto.descripcion?.trim()
            ? dto.descripcion.trim()
            : null
          : actual.descripcion;
      const estadoFinal: EstadoOperativoHito = dto.estadoOperativo ?? actual.estadoOperativo;
      const libreAccesoFinal = dto.libreAcceso ?? actual.libreAcceso;

      const categoriasFinal =
        dto.categorias !== undefined ? this.normalizarCategorias(dto.categorias) : null;

      let horariosFinal: HorarioNormalizado[] | null = null;
      if (dto.horarios !== undefined) {
        horariosFinal = this.prepararHorarios(libreAccesoFinal, dto.horarios);
      } else if (dto.libreAcceso !== undefined) {
        if (libreAccesoFinal) {
          horariosFinal = [];
        } else if (actual.horarios.length === 0) {
          throw new BadRequestException(
            'RR-05: Un hito sin libre acceso debe tener al menos un horario de visita.',
          );
        }
      }

      let idUbicacionFinal = actual.ubicacion.id;
      if (dto.ubicacion) {
        const { ubicacion } = await this.ubicacionesService.obtenerOCrear(dto.ubicacion, manager);
        idUbicacionFinal = ubicacion.id;
      }

      try {
        await manager.query(
          `
            UPDATE hito
            SET id_parroquia = $1,
                nombre_hito = $2,
                descripcion = $3,
                estado_operativo = $4,
                libre_acceso = $5,
                id_ubicacion_geografica = $6
            WHERE id_hito = $7
          `,
          [
            idParroquiaFinal,
            nombreFinal,
            descripcionFinal,
            estadoFinal,
            libreAccesoFinal,
            idUbicacionFinal,
            id,
          ],
        );
      } catch (error) {
        this.manejarErrorUnicidadHito(error);
        throw error;
      }

      if (categoriasFinal !== null) {
        await manager.query(`DELETE FROM hito_categoria WHERE id_hito = $1`, [id]);
        await this.insertarCategorias(id, categoriasFinal, manager);
      }

      if (horariosFinal !== null) {
        await manager.query(`DELETE FROM cuenta_con WHERE id_hito = $1`, [id]);
        await this.insertarHorariosHito(id, horariosFinal, manager);
      }

      const actualizado = await this.obtenerHito(id, usuario, manager);
      const actividadesCanceladas = ESTADOS_QUE_CANCELAN_ACTIVIDADES.has(estadoFinal)
        ? Math.max(0, activasAntes - actualizado.resumenOperativo.actividadesActivas)
        : 0;

      return { hito: actualizado, actividadesCanceladas };
    });
  }

  async cambiarEstado(
    id: number,
    dto: CambiarEstadoHitoDto,
    usuario: UsuarioSesion,
  ): Promise<RespuestaCambioEstadoHito> {
    const actual = await this.obtenerHito(id, usuario);

    if (usuario.rol === Rol.ENTE_PUBLICO) {
      const tieneCompetencia = await this.verificarCompetenciaEnte(
        usuario.id,
        actual.municipio.id,
      );
      if (!tieneCompetencia) {
        throw new ForbiddenException(
          'No tienes competencia territorial sobre el municipio de este hito.',
        );
      }
    }

    const activasAntes = actual.resumenOperativo.actividadesActivas;

    await this.dataSource.query(
      `UPDATE hito SET estado_operativo = $1 WHERE id_hito = $2`,
      [dto.estadoOperativo, id],
    );

    const actualizado = await this.obtenerHito(id, usuario);
    const actividadesCanceladas = ESTADOS_QUE_CANCELAN_ACTIVIDADES.has(dto.estadoOperativo)
      ? Math.max(0, activasAntes - actualizado.resumenOperativo.actividadesActivas)
      : 0;

    return {
      hito: actualizado,
      actividadesCanceladas,
    };
  }

  async eliminarHitoLogico(id: number, usuario: UsuarioSesion): Promise<MensajeEliminacionHito> {
    const actual = await this.obtenerHito(id, usuario);

    if (actual.estadoOperativo === 'cerrado permanentemente') {
      return {
        mensaje: 'El hito ya se encontraba cerrado permanentemente (borrado lógico).',
        id,
        estadoOperativo: 'cerrado permanentemente',
        actividadesCanceladas: 0,
      };
    }

    const activasAntes = actual.resumenOperativo.actividadesActivas;

    await this.dataSource.query(
      `UPDATE hito SET estado_operativo = 'cerrado permanentemente' WHERE id_hito = $1`,
      [id],
    );

    const actualizado = await this.obtenerHito(id, usuario);
    const actividadesCanceladas = Math.max(
      0,
      activasAntes - actualizado.resumenOperativo.actividadesActivas,
    );

    return {
      mensaje: 'Hito cerrado permanentemente (borrado lógico).',
      id,
      estadoOperativo: 'cerrado permanentemente',
      actividadesCanceladas,
    };
  }

  private async asegurarParroquiaExiste(idParroquia: number, db: EjecutorSql): Promise<void> {
    const filas = await db.query<{ id_parroquia: string | number }[]>(
      `SELECT id_parroquia FROM parroquia WHERE id_parroquia = $1`,
      [idParroquia],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la parroquia especificada.');
    }
  }

  private async verificarCompetenciaEnte(
    idEntePublico: number,
    idMunicipio: number,
  ): Promise<boolean> {
    const filas = await this.dataSource.query<{ existe: number }[]>(
      `
        SELECT 1 AS existe
        FROM competencia
        WHERE id_ente_publico = $1
          AND id_municipio = $2
        LIMIT 1
      `,
      [idEntePublico, idMunicipio],
    );
    return filas.length > 0;
  }

  private async consultarHitosMismaCoordenada(
    latitud: number,
    longitud: number,
    excluirIdHito?: number,
    ejecutor?: EjecutorSql,
  ): Promise<HitoCoordenadaItem[]> {
    const db = ejecutor ?? this.dataSource;
    const params: unknown[] = [latitud, longitud];
    let filtroExclusion = '';
    if (excluirIdHito !== undefined) {
      params.push(excluirIdHito);
      filtroExclusion = `AND h.id_hito <> $${params.length}`;
    }

    const filas = await db.query<FilaMismaCoordenada[]>(
      `
        SELECT h.id_hito,
               h.nombre_hito,
               h.estado_operativo,
               p.nombre_parroquia,
               u.elevacion_sobre_nivel_mar,
               u.altura_dentro_estructura
        FROM hito h
        JOIN ubicacion_geografica u ON u.id_ubicacion_geografica = h.id_ubicacion_geografica
        JOIN parroquia p ON p.id_parroquia = h.id_parroquia
        WHERE u.latitud = $1
          AND u.longitud = $2
          ${filtroExclusion}
        ORDER BY u.altura_dentro_estructura DESC, h.nombre_hito ASC
      `,
      params,
    );

    return filas.map((fila) => ({
      id: Number(fila.id_hito),
      nombre: fila.nombre_hito,
      estadoOperativo: fila.estado_operativo,
      parroquia: fila.nombre_parroquia,
      elevacionSobreNivelMar: Number(fila.elevacion_sobre_nivel_mar),
      alturaDentroEstructura: Number(fila.altura_dentro_estructura),
    }));
  }

  private async obtenerHorariosDeHito(
    idHito: number,
    db: EjecutorSql,
  ): Promise<HorarioHitoDetalle[]> {
    const filas = await db.query<FilaHorarioHito[]>(
      `
        SELECT cc.id_cuenta_con,
               ho.id_horario,
               ho.dia_semana,
               ho.hora_apertura::text,
               ho.hora_cierre::text,
               cc.dia_especial,
               TO_CHAR(cc.fecha, 'YYYY-MM-DD') AS fecha
        FROM cuenta_con cc
        JOIN horario ho ON ho.id_horario = cc.id_horario
        WHERE cc.id_hito = $1
        ORDER BY cc.dia_especial ASC, ${CASE_DIA_SEMANA} ASC, ho.hora_apertura ASC, cc.fecha ASC
      `,
      [idHito],
    );

    return filas.map((fila) => ({
      idCuentaCon: Number(fila.id_cuenta_con),
      idHorario: Number(fila.id_horario),
      diaSemana: fila.dia_semana,
      horaApertura: String(fila.hora_apertura).slice(0, 5),
      horaCierre: String(fila.hora_cierre).slice(0, 5),
      diaEspecial: Boolean(fila.dia_especial),
      fecha: fila.fecha ? String(fila.fecha).slice(0, 10) : null,
    }));
  }

  private async obtenerResumenOperativo(idHito: number, db: EjecutorSql) {
    const filas = await db.query<FilaResumenOperativo[]>(
      `
        SELECT
          (
            SELECT COUNT(*)
            FROM actividad a
            JOIN cronograma c ON c.id_cronograma = a.id_cronograma
            WHERE c.id_hito = $1 AND a.estado_actividad = 'Activa'
          ) AS actividades_activas,
          (SELECT COUNT(*) FROM cronograma c WHERE c.id_hito = $1) AS total_cronogramas,
          (SELECT COUNT(DISTINCT cf.id_ruta_turistica) FROM conforma cf WHERE cf.id_hito = $1) AS total_rutas,
          (SELECT COUNT(*) FROM punto_geoespacial pg WHERE pg.id_hito = $1) AS total_puntos_ra
      `,
      [idHito],
    );
    const fila = filas[0];
    return {
      actividadesActivas: Number(fila?.actividades_activas ?? 0),
      totalCronogramas: Number(fila?.total_cronogramas ?? 0),
      totalRutas: Number(fila?.total_rutas ?? 0),
      totalPuntosRa: Number(fila?.total_puntos_ra ?? 0),
    };
  }

  private normalizarCategorias(categorias: string[]): string[] {
    const limpias: string[] = [];
    const vistas = new Set<string>();

    for (const raw of categorias) {
      const normalizada = raw.trim().toLowerCase();
      if (normalizada.length === 0) {
        continue;
      }
      if (!vistas.has(normalizada)) {
        vistas.add(normalizada);
        limpias.push(normalizada);
      }
    }

    if (limpias.length === 0) {
      throw new BadRequestException(
        'RR-06: Todo hito debe tener al menos una categoría temática.',
      );
    }

    return limpias;
  }

  private prepararHorarios(
    libreAcceso: boolean,
    horarios?: HorarioHitoDto[],
  ): HorarioNormalizado[] {
    const lista = horarios ?? [];

    if (libreAcceso) {
      if (lista.length > 0) {
        throw new BadRequestException(
          'Un hito de libre acceso no debe incluir horarios de visita en cuenta_con.',
        );
      }
      return [];
    }

    if (lista.length === 0) {
      throw new BadRequestException(
        'RR-05: Un hito sin libre acceso debe tener al menos un horario de visita.',
      );
    }

    const claves = new Set<string>();
    const normalizados: HorarioNormalizado[] = [];

    for (const item of lista) {
      if (item.horaApertura >= item.horaCierre) {
        throw new BadRequestException(
          'RR-03: La hora de apertura debe ser estrictamente anterior a la hora de cierre.',
        );
      }

      let diaSemana: DiaSemana;
      let fechaSql: string | null = null;

      if (item.diaEspecial) {
        if (!item.fecha) {
          throw new BadRequestException(
            'RR-07: Un horario de día especial debe indicar la fecha.',
          );
        }
        diaSemana = this.derivarDiaSemanaDesdeFecha(item.fecha);
        if (item.diaSemana && item.diaSemana !== diaSemana) {
          throw new BadRequestException(
            `RR-07: La fecha ${item.fecha} corresponde a ${diaSemana}, no a ${item.diaSemana}.`,
          );
        }
        fechaSql = `${item.fecha} 00:00:00`;
      } else {
        if (item.fecha) {
          throw new BadRequestException(
            'RR-07: Un horario regular no puede tener fecha asignada.',
          );
        }
        if (!item.diaSemana) {
          throw new BadRequestException(
            'RR-03: Todo horario regular debe especificar el día de la semana.',
          );
        }
        diaSemana = item.diaSemana;
      }

      const clave = `${diaSemana}|${item.horaApertura}|${item.horaCierre}`;
      if (claves.has(clave)) {
        throw new ConflictException(
          `El horario ${diaSemana} ${item.horaApertura}–${item.horaCierre} está repetido para este hito.`,
        );
      }
      claves.add(clave);

      normalizados.push({
        diaSemana,
        horaApertura: item.horaApertura,
        horaCierre: item.horaCierre,
        diaEspecial: item.diaEspecial,
        fechaSql,
      });
    }

    return normalizados;
  }

  private derivarDiaSemanaDesdeFecha(fecha: string): DiaSemana {
    const partes = fecha.split('-').map(Number);
    if (partes.length !== 3 || partes.some((n) => Number.isNaN(n))) {
      throw new BadRequestException('RR-07: La fecha del día especial no es válida.');
    }
    const [anio, mes, dia] = partes;
    const fechaUtc = new Date(Date.UTC(anio, mes - 1, dia));
    if (
      fechaUtc.getUTCFullYear() !== anio ||
      fechaUtc.getUTCMonth() !== mes - 1 ||
      fechaUtc.getUTCDate() !== dia
    ) {
      throw new BadRequestException('RR-07: La fecha del día especial no existe en el calendario.');
    }
    return DIAS_POR_INDICE_UTC[fechaUtc.getUTCDay()];
  }

  private async insertarCategorias(
    idHito: number,
    categorias: string[],
    manager: EntityManager,
  ): Promise<void> {
    for (const categoria of categorias) {
      await manager.query(
        `INSERT INTO hito_categoria (id_hito, categoria) VALUES ($1, $2)`,
        [idHito, categoria],
      );
    }
  }

  private async insertarHorariosHito(
    idHito: number,
    horarios: HorarioNormalizado[],
    manager: EntityManager,
  ): Promise<void> {
    for (const item of horarios) {
      const { horario } = await this.horariosService.obtenerOCrear(
        {
          diaSemana: item.diaSemana,
          horaApertura: item.horaApertura,
          horaCierre: item.horaCierre,
        },
        manager,
      );

      try {
        await manager.query(
          `
            INSERT INTO cuenta_con (id_hito, id_horario, dia_especial, fecha)
            VALUES ($1, $2, $3, $4)
          `,
          [idHito, horario.id, item.diaEspecial, item.fechaSql],
        );
      } catch (error) {
        if (esCodigoPg(error, '23505')) {
          throw new ConflictException(
            'El hito ya tiene asignada esa misma franja horaria (uq_cuenta_con_clave).',
          );
        }
        throw error;
      }
    }
  }

  private manejarErrorUnicidadHito(error: unknown): void {
    if (!esCodigoPg(error, '23505')) {
      return;
    }
    const constraint = obtenerConstraintPg(error);
    if (!constraint || constraint === 'uq_hito_clave') {
      throw new ConflictException(
        'Ya existe un hito patrimonial con ese nombre dentro de la parroquia seleccionada.',
      );
    }
  }

  private mapearHitoResumen(fila: FilaHito): HitoResumen {
    const estadoOperativo = fila.estado_operativo;
    return {
      id: Number(fila.id_hito),
      nombre: fila.nombre_hito,
      descripcion: fila.descripcion ?? null,
      estadoOperativo,
      libreAcceso: Boolean(fila.libre_acceso),
      admiteActividades: !ESTADOS_QUE_CANCELAN_ACTIVIDADES.has(estadoOperativo),
      categorias: Array.isArray(fila.categorias) ? fila.categorias : [],
      parroquia: {
        id: Number(fila.id_parroquia),
        nombre: fila.nombre_parroquia,
      },
      municipio: {
        id: Number(fila.id_municipio),
        nombre: fila.nombre_municipio,
      },
      estado: {
        id: Number(fila.id_estado),
        nombre: fila.nombre_estado,
      },
      ubicacion: {
        id: Number(fila.id_ubicacion_geografica),
        latitud: Number(fila.latitud),
        longitud: Number(fila.longitud),
        elevacionSobreNivelMar: Number(fila.elevacion_sobre_nivel_mar),
        alturaDentroEstructura: Number(fila.altura_dentro_estructura),
      },
      enMiCompetencia: Boolean(fila.en_mi_competencia),
    };
  }
}
