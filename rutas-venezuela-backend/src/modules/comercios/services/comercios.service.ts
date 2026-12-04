import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { UsuarioAutenticado } from '../../auth/models/usuario-autenticado.model.js';
import { esCodigoPg, obtenerConstraintPg } from '../../../common/utils/postgres-error.util.js';
import { UbicacionesService } from '../../hitos/services/ubicaciones.service.js';
import type { CrearHorarioDto } from '../../territorio/dto/horario.dto.js';
import type { DiaSemana } from '../../territorio/models/territorio.model.js';
import { HorariosService } from '../../territorio/services/horarios.service.js';
import type {
  ActualizarComercioDto,
  ConsultarComerciosDto,
  CrearComercioDto,
  SincronizarHorariosComercioDto,
  SortComercio,
} from '../dto/comercio.dto.js';
import type {
  CatalogosComerciosRespuesta,
  CoUbicadoComercioItem,
  ComercioDetalle,
  ComercioResumen,
  ConteosComercio,
  HorarioComercioItem,
  MensajeEliminacionComercio,
  MiComercioRespuesta,
} from '../models/comercio.model.js';

interface FilaComercio {
  id_comercio: string | number;
  id_perfil: string | number;
  rif: string;
  razon_social: string;
  categoria_comercial: string;
  aforo: string | number;
  permiso_sanitario: string;
  cuenta_bancaria?: string;
  id_ubicacion_geografica: string | number;
  latitud: string | number;
  longitud: string | number;
  elevacion_sobre_nivel_mar: string | number;
  altura_dentro_estructura: string | number;
  total_horarios: string | number;
}

interface FilaHorarioComercio {
  id_comercio: string | number;
  id_horario: string | number;
  dia_semana: DiaSemana;
  hora_apertura: string;
  hora_cierre: string;
}

interface FilaCoUbicado {
  tipo: 'comercio' | 'hito';
  id: string | number;
  nombre: string;
  detalle: string;
  elevacion_sobre_nivel_mar: string | number;
  altura_dentro_estructura: string | number;
}

interface FilaConteosComercio {
  total_experiencias: string | number;
  total_credenciales: string | number;
  total_reportes: string | number;
}

interface FilaTotal {
  total: string | number;
}

type EjecutorSql = Pick<EntityManager, 'query'>;

const ORDEN_COMERCIOS_SQL: Record<SortComercio, string> = {
  razonSocial: 'c.razon_social',
  rif: 'c.rif',
  categoriaComercial: 'c.categoria_comercial',
  aforo: 'c.aforo',
  totalHorarios: 'COUNT(DISTINCT d.id_horario)',
  id: 'c.id_comercio',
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
 * Servicio de gestión de comercios aliados, ubicación 3D (`UbicacionesService`),
 * horarios (`HorariosService` en `disponible`) y resguardo de cuenta bancaria (`[REQ-24]`, `D-31`).
 */
@Injectable()
export class ComerciosService {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(HorariosService) private readonly horariosService: HorariosService,
    @Inject(UbicacionesService) private readonly ubicacionesService: UbicacionesService,
  ) {}

  async obtenerCatalogos(): Promise<CatalogosComerciosRespuesta> {
    const filas = await this.dataSource.query<{ categoria_comercial: string }[]>(
      'SELECT DISTINCT categoria_comercial FROM comercio ORDER BY categoria_comercial ASC',
    );
    return {
      categoriasComerciales: filas.map((f) => f.categoria_comercial),
    };
  }

  async listarComercios(
    consulta: ConsultarComerciosDto,
    usuario: Pick<UsuarioAutenticado, 'id' | 'rol'>,
  ): Promise<ResultadoPaginado<ComercioResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortComercio = consulta.sortBy ?? 'razonSocial';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.categoriaComercial) {
      params.push(consulta.categoriaComercial);
      condiciones.push(`LOWER(c.categoria_comercial) = LOWER($${params.length})`);
    }

    if (consulta.diaSemana) {
      params.push(consulta.diaSemana);
      condiciones.push(`
        EXISTS (
          SELECT 1
          FROM disponible d_f
          INNER JOIN horario ho_f ON ho_f.id_horario = d_f.id_horario
          WHERE d_f.id_comercio = c.id_comercio
            AND ho_f.dia_semana = $${params.length}
        )
      `);
    }

    if (consulta.aforoMin !== undefined) {
      params.push(consulta.aforoMin);
      condiciones.push(`c.aforo >= $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`(
        c.rif ILIKE $${idx}
        OR c.razon_social ILIKE $${idx}
        OR c.categoria_comercial ILIKE $${idx}
        OR c.permiso_sanitario ILIKE $${idx}
      )`);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM comercio c ${whereSql}`,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    if (total === 0) {
      return paginar([], 0, { page, limit, sortBy, order });
    }

    const columnaOrden = ORDEN_COMERCIOS_SQL[sortBy] ?? ORDEN_COMERCIOS_SQL.razonSocial;
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;
    const incluirCuentaBancaria = usuario.rol === Rol.ADMINISTRADOR;

    const filas = await this.dataSource.query<FilaComercio[]>(
      `
        SELECT c.id_comercio,
               c.id_perfil,
               c.rif,
               c.razon_social,
               c.categoria_comercial,
               c.aforo,
               c.permiso_sanitario,
               ${incluirCuentaBancaria ? 'c.cuenta_bancaria,' : ''}
               u.id_ubicacion_geografica,
               u.latitud,
               u.longitud,
               u.elevacion_sobre_nivel_mar,
               u.altura_dentro_estructura,
               COUNT(DISTINCT d.id_horario) AS total_horarios
        FROM comercio c
        INNER JOIN ubicacion_geografica u ON u.id_ubicacion_geografica = c.id_ubicacion_geografica
        LEFT JOIN disponible d ON d.id_comercio = c.id_comercio
        ${whereSql}
        GROUP BY c.id_comercio, u.id_ubicacion_geografica
        ORDER BY ${columnaOrden} ${order}, c.id_comercio ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    const idsComercios = filas.map((f) => Number(f.id_comercio));
    const horariosPorComercio = await this.cargarHorariosEnLote(idsComercios);

    const data: ComercioResumen[] = filas.map((f) => {
      const id = Number(f.id_comercio);
      const horarios = horariosPorComercio.get(id) ?? [];
      const resumen: ComercioResumen = {
        id,
        idPerfil: Number(f.id_perfil),
        rif: f.rif,
        razonSocial: f.razon_social,
        categoriaComercial: f.categoria_comercial,
        aforo: Number(f.aforo),
        permisoSanitario: f.permiso_sanitario,
        ubicacion: {
          id: Number(f.id_ubicacion_geografica),
          latitud: Number(f.latitud),
          longitud: Number(f.longitud),
          elevacionSobreNivelMar: Number(f.elevacion_sobre_nivel_mar),
          alturaDentroEstructura: Number(f.altura_dentro_estructura),
        },
        horarios,
        totalHorarios: Number(f.total_horarios),
      };
      if (incluirCuentaBancaria && f.cuenta_bancaria !== undefined) {
        resumen.cuentaBancaria = f.cuenta_bancaria;
      }
      return resumen;
    });

    return paginar(data, total, { page, limit, sortBy, order });
  }

  async obtenerComercio(
    id: number,
    usuario: Pick<UsuarioAutenticado, 'id' | 'rol'>,
    ejecutor?: EjecutorSql,
  ): Promise<ComercioDetalle> {
    const db = ejecutor ?? this.dataSource;
    const incluirCuentaBancaria =
      usuario.rol === Rol.ADMINISTRADOR ||
      (usuario.rol === Rol.COMERCIO && usuario.id === id);

    const filas = await db.query<FilaComercio[]>(
      `
        SELECT c.id_comercio,
               c.id_perfil,
               c.rif,
               c.razon_social,
               c.categoria_comercial,
               c.aforo,
               c.permiso_sanitario,
               ${incluirCuentaBancaria ? 'c.cuenta_bancaria,' : ''}
               u.id_ubicacion_geografica,
               u.latitud,
               u.longitud,
               u.elevacion_sobre_nivel_mar,
               u.altura_dentro_estructura,
               COUNT(DISTINCT d.id_horario) AS total_horarios
        FROM comercio c
        INNER JOIN ubicacion_geografica u ON u.id_ubicacion_geografica = c.id_ubicacion_geografica
        LEFT JOIN disponible d ON d.id_comercio = c.id_comercio
        WHERE c.id_comercio = $1
        GROUP BY c.id_comercio, u.id_ubicacion_geografica
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el comercio aliado especificado.');
    }

    const f = filas[0];
    const idPerfil = Number(f.id_perfil);
    const latitud = Number(f.latitud);
    const longitud = Number(f.longitud);

    const [horariosPorComercio, coUbicadosFilas, conteosFilas] = await Promise.all([
      this.cargarHorariosEnLote([id], db),
      db.query<FilaCoUbicado[]>(
        `
          SELECT 'comercio'::text AS tipo,
                 c2.id_comercio AS id,
                 c2.razon_social AS nombre,
                 c2.categoria_comercial AS detalle,
                 u2.elevacion_sobre_nivel_mar,
                 u2.altura_dentro_estructura
          FROM comercio c2
          INNER JOIN ubicacion_geografica u2 ON u2.id_ubicacion_geografica = c2.id_ubicacion_geografica
          WHERE u2.latitud = $1 AND u2.longitud = $2 AND c2.id_comercio <> $3
          UNION ALL
          SELECT 'hito'::text AS tipo,
                 h.id_hito AS id,
                 h.nombre_hito AS nombre,
                 h.estado_operativo AS detalle,
                 u3.elevacion_sobre_nivel_mar,
                 u3.altura_dentro_estructura
          FROM hito h
          INNER JOIN ubicacion_geografica u3 ON u3.id_ubicacion_geografica = h.id_ubicacion_geografica
          WHERE u3.latitud = $1 AND u3.longitud = $2
          ORDER BY tipo ASC, nombre ASC
        `,
        [latitud, longitud, id],
      ),
      db.query<FilaConteosComercio[]>(
        `
          SELECT
            (SELECT COUNT(*) FROM experiencia_turistica et WHERE et.id_comercio = $1) AS total_experiencias,
            (SELECT COUNT(*) FROM credencial_digital cd WHERE cd.id_perfil_valida = $2) AS total_credenciales,
            (SELECT COUNT(*) FROM reporte_ruta rr WHERE rr.id_perfil_genera = $2) AS total_reportes
        `,
        [id, idPerfil],
      ),
    ]);

    const horarios = horariosPorComercio.get(id) ?? [];
    const coUbicados: CoUbicadoComercioItem[] = coUbicadosFilas.map((cu) => ({
      tipo: cu.tipo,
      id: Number(cu.id),
      nombre: cu.nombre,
      detalle: cu.detalle,
      elevacionSobreNivelMar: Number(cu.elevacion_sobre_nivel_mar),
      alturaDentroEstructura: Number(cu.altura_dentro_estructura),
    }));

    const conteoFila = conteosFilas[0];
    const conteos: ConteosComercio = {
      totalExperiencias: Number(conteoFila?.total_experiencias ?? 0),
      totalCredencialesValidadas: Number(conteoFila?.total_credenciales ?? 0),
      totalReportes: Number(conteoFila?.total_reportes ?? 0),
    };

    const detalle: ComercioDetalle = {
      id,
      idPerfil,
      rif: f.rif,
      razonSocial: f.razon_social,
      categoriaComercial: f.categoria_comercial,
      aforo: Number(f.aforo),
      permisoSanitario: f.permiso_sanitario,
      ubicacion: {
        id: Number(f.id_ubicacion_geografica),
        latitud,
        longitud,
        elevacionSobreNivelMar: Number(f.elevacion_sobre_nivel_mar),
        alturaDentroEstructura: Number(f.altura_dentro_estructura),
      },
      horarios,
      totalHorarios: horarios.length,
      coUbicados,
      conteos,
    };

    if (incluirCuentaBancaria && f.cuenta_bancaria !== undefined) {
      detalle.cuentaBancaria = f.cuenta_bancaria;
    }

    return detalle;
  }

  async obtenerMiComercio(idComercio: number): Promise<MiComercioRespuesta> {
    const detalle = await this.obtenerComercio(idComercio, {
      id: idComercio,
      rol: Rol.COMERCIO,
    });
    return {
      ...detalle,
      cuentaBancaria: detalle.cuentaBancaria ?? '',
      resumen: {
        totalHorarios: detalle.horarios.length,
        totalExperiencias: detalle.conteos.totalExperiencias,
        totalCredencialesValidadas: detalle.conteos.totalCredencialesValidadas,
      },
    };
  }

  async crearComercio(dto: CrearComercioDto): Promise<ComercioDetalle> {
    const horariosUnicos = this.deduplicarHorarios(dto.horarios ?? []);

    const idCreado = await this.dataSource.transaction(async (manager) => {
      const { ubicacion } = await this.ubicacionesService.obtenerOCrear(dto.ubicacion, manager);

      try {
        const filasPerfil = await manager.query<{ id_perfil: string | number }[]>(
          'INSERT INTO perfil (contrasena) VALUES ($1) RETURNING id_perfil',
          [dto.contrasena],
        );
        const idPerfil = Number(filasPerfil[0].id_perfil);

        const filasComercio = await manager.query<{ id_comercio: string | number }[]>(
          `
            INSERT INTO comercio (
              rif,
              razon_social,
              categoria_comercial,
              aforo,
              permiso_sanitario,
              cuenta_bancaria,
              id_ubicacion_geografica,
              id_perfil
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING id_comercio
          `,
          [
            dto.rif.trim().toUpperCase(),
            dto.razonSocial.trim(),
            dto.categoriaComercial.trim().toLowerCase(),
            dto.aforo,
            dto.permisoSanitario.trim(),
            dto.cuentaBancaria.trim(),
            ubicacion.id,
            idPerfil,
          ],
        );
        const idComercio = Number(filasComercio[0].id_comercio);

        await this.reemplazarHorariosDisponibles(idComercio, horariosUnicos, manager, false);

        return idComercio;
      } catch (error) {
        this.traducirErrorPg(error);
        throw error;
      }
    });

    return this.obtenerComercio(idCreado, { id: 0, rol: Rol.ADMINISTRADOR });
  }

  async actualizarComercio(
    id: number,
    dto: ActualizarComercioDto,
    usuario: Pick<UsuarioAutenticado, 'id' | 'rol'>,
  ): Promise<ComercioDetalle> {
    await this.dataSource.transaction(async (manager) => {
      const actual = await this.obtenerIdentidadComercio(id, manager);

      let idUbicacion = actual.idUbicacion;
      if (dto.ubicacion) {
        const res = await this.ubicacionesService.obtenerOCrear(dto.ubicacion, manager);
        idUbicacion = res.ubicacion.id;
      }

      const razonSocial = dto.razonSocial?.trim() ?? actual.razonSocial;
      const categoriaComercial =
        dto.categoriaComercial?.trim().toLowerCase() ?? actual.categoriaComercial;
      const aforo = dto.aforo ?? actual.aforo;
      const permisoSanitario = dto.permisoSanitario?.trim() ?? actual.permisoSanitario;
      const cuentaBancaria = dto.cuentaBancaria?.trim() ?? actual.cuentaBancaria;

      try {
        await manager.query(
          `
            UPDATE comercio
            SET razon_social = $1,
                categoria_comercial = $2,
                aforo = $3,
                permiso_sanitario = $4,
                cuenta_bancaria = $5,
                id_ubicacion_geografica = $6
            WHERE id_comercio = $7
          `,
          [
            razonSocial,
            categoriaComercial,
            aforo,
            permisoSanitario,
            cuentaBancaria,
            idUbicacion,
            id,
          ],
        );

        if (dto.contrasena !== undefined) {
          await manager.query('UPDATE perfil SET contrasena = $1 WHERE id_perfil = $2', [
            dto.contrasena,
            actual.idPerfil,
          ]);
        }

        if (dto.horarios !== undefined) {
          await this.reemplazarHorariosDisponibles(
            id,
            this.deduplicarHorarios(dto.horarios),
            manager,
            true,
          );
        }
      } catch (error) {
        this.traducirErrorPg(error);
        throw error;
      }
    });

    return this.obtenerComercio(id, usuario);
  }

  async actualizarMiComercio(
    idComercio: number,
    dto: ActualizarComercioDto,
  ): Promise<MiComercioRespuesta> {
    await this.actualizarComercio(idComercio, dto, {
      id: idComercio,
      rol: Rol.COMERCIO,
    });
    return this.obtenerMiComercio(idComercio);
  }

  async sincronizarHorarios(
    id: number,
    dto: SincronizarHorariosComercioDto,
    usuario: Pick<UsuarioAutenticado, 'id' | 'rol'>,
  ): Promise<ComercioDetalle> {
    const horariosUnicos = this.deduplicarHorarios(dto.horarios);

    await this.dataSource.transaction(async (manager) => {
      await this.obtenerIdentidadComercio(id, manager);
      await this.reemplazarHorariosDisponibles(id, horariosUnicos, manager, true);
    });

    return this.obtenerComercio(id, usuario);
  }

  async eliminarComercio(id: number): Promise<MensajeEliminacionComercio> {
    const actual = await this.obtenerComercio(id, { id: 0, rol: Rol.ADMINISTRADOR });
    const { totalExperiencias, totalCredencialesValidadas, totalReportes } = actual.conteos;

    if (totalExperiencias > 0 || totalCredencialesValidadas > 0 || totalReportes > 0) {
      const partes: string[] = [];
      if (totalExperiencias > 0) partes.push(`${totalExperiencias} experiencia(s) promocional(es)`);
      if (totalCredencialesValidadas > 0) {
        partes.push(`${totalCredencialesValidadas} credencial(es) validada(s)`);
      }
      if (totalReportes > 0) partes.push(`${totalReportes} reporte(s) de incidencia`);
      throw new ConflictException(
        `No es posible eliminar el comercio ${actual.rif} porque tiene historial operativo asociado: ${partes.join(', ')}.`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.query('DELETE FROM comercio WHERE id_comercio = $1', [id]);
      await manager.query('DELETE FROM perfil WHERE id_perfil = $1', [actual.idPerfil]);
    });

    return {
      mensaje: 'Comercio aliado eliminado correctamente.',
      id,
    };
  }

  private async obtenerIdentidadComercio(
    id: number,
    db: EjecutorSql,
  ): Promise<{
    id: number;
    idPerfil: number;
    idUbicacion: number;
    razonSocial: string;
    categoriaComercial: string;
    aforo: number;
    permisoSanitario: string;
    cuentaBancaria: string;
  }> {
    const filas = await db.query<
      {
        id_comercio: string | number;
        id_perfil: string | number;
        id_ubicacion_geografica: string | number;
        razon_social: string;
        categoria_comercial: string;
        aforo: string | number;
        permiso_sanitario: string;
        cuenta_bancaria: string;
      }[]
    >(
      `
        SELECT id_comercio,
               id_perfil,
               id_ubicacion_geografica,
               razon_social,
               categoria_comercial,
               aforo,
               permiso_sanitario,
               cuenta_bancaria
        FROM comercio
        WHERE id_comercio = $1
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el comercio aliado especificado.');
    }

    const f = filas[0];
    return {
      id: Number(f.id_comercio),
      idPerfil: Number(f.id_perfil),
      idUbicacion: Number(f.id_ubicacion_geografica),
      razonSocial: f.razon_social,
      categoriaComercial: f.categoria_comercial,
      aforo: Number(f.aforo),
      permisoSanitario: f.permiso_sanitario,
      cuentaBancaria: f.cuenta_bancaria,
    };
  }

  private async cargarHorariosEnLote(
    idsComercios: number[],
    db: EjecutorSql = this.dataSource,
  ): Promise<Map<number, HorarioComercioItem[]>> {
    const mapa = new Map<number, HorarioComercioItem[]>();
    if (idsComercios.length === 0) {
      return mapa;
    }

    const filas = await db.query<FilaHorarioComercio[]>(
      `
        SELECT d.id_comercio,
               ho.id_horario,
               ho.dia_semana,
               ho.hora_apertura::text,
               ho.hora_cierre::text
        FROM disponible d
        INNER JOIN horario ho ON ho.id_horario = d.id_horario
        WHERE d.id_comercio = ANY($1::numeric[])
        ORDER BY ${CASE_DIA_SEMANA}, ho.hora_apertura ASC
      `,
      [idsComercios],
    );

    for (const fila of filas) {
      const id = Number(fila.id_comercio);
      const lista = mapa.get(id) ?? [];
      lista.push({
        idHorario: Number(fila.id_horario),
        diaSemana: fila.dia_semana,
        horaApertura: fila.hora_apertura.slice(0, 5),
        horaCierre: fila.hora_cierre.slice(0, 5),
      });
      mapa.set(id, lista);
    }

    return mapa;
  }

  private deduplicarHorarios(horarios: CrearHorarioDto[]): CrearHorarioDto[] {
    const vistos = new Set<string>();
    const unicos: CrearHorarioDto[] = [];
    for (const h of horarios) {
      const clave = `${h.diaSemana}|${h.horaApertura}|${h.horaCierre}`;
      if (!vistos.has(clave)) {
        vistos.add(clave);
        unicos.push(h);
      }
    }
    return unicos;
  }

  private async reemplazarHorariosDisponibles(
    idComercio: number,
    horarios: CrearHorarioDto[],
    manager: EntityManager,
    limpiarPrevios: boolean,
  ): Promise<void> {
    if (limpiarPrevios) {
      await manager.query('DELETE FROM disponible WHERE id_comercio = $1', [idComercio]);
    }
    for (const h of horarios) {
      const { horario } = await this.horariosService.obtenerOCrear(h, manager);
      await manager.query(
        'INSERT INTO disponible (id_comercio, id_horario) VALUES ($1, $2)',
        [idComercio, horario.id],
      );
    }
  }

  private traducirErrorPg(error: unknown): void {
    if (esCodigoPg(error, '23505')) {
      const constraint = obtenerConstraintPg(error);
      if (constraint === 'uq_comercio_clave') {
        throw new ConflictException('Ya existe un comercio aliado registrado con ese RIF.');
      }
      if (constraint === 'uq_comercio_razon_social') {
        throw new ConflictException(
          'RR-57: Ya existe un comercio aliado registrado con esa razón social.',
        );
      }
      throw new ConflictException('Ya existe un registro duplicado para el comercio aliado.');
    }
  }
}
