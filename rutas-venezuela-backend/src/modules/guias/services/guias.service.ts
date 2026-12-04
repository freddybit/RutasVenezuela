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
  ActualizarGuiaDto,
  AdscribirRutaGuiaDto,
  ConsultarGuiasDto,
  CrearGuiaDto,
  SincronizarRutasGuiaDto,
  SortGuia,
} from '../dto/guia.dto.js';
import type {
  CatalogosGuiasRespuesta,
  ConteosGuia,
  GuiaDetalle,
  GuiaResumen,
  MensajeDesadscripcionRuta,
  MensajeEliminacionGuia,
  MiGuiaRespuesta,
  MunicipioGuiaItem,
  RutaAsignadaGuiaItem,
  RutaFijaActivaItem,
} from '../models/guia.model.js';

interface FilaGuia {
  id_guia: string | number;
  id_perfil: string | number;
  rtn: string;
  codigo_licencia: string;
  acreditacion: string;
  anios_trayectoria: string | number;
  tarifa_horaria: string | number;
  total_rutas: string | number;
}

interface FilaEspecialidad {
  id_guia: string | number;
  especialidad: string;
}

interface FilaIdioma {
  id_guia: string | number;
  idioma: string;
}

interface FilaMunicipioGuia {
  id_guia: string | number;
  id_municipio: string | number;
  nombre_municipio: string;
  id_estado: string | number;
  nombre_estado: string;
}

interface FilaRutaAsignada {
  id_ruta_turistica: string | number;
  nombre_recorrido: string;
  id_municipio: string | number;
  nombre_municipio: string;
  id_estado: string | number;
  nombre_estado: string;
  duracion: string | number;
  nivel_dificultad: string;
  estado_ruta: string;
}

interface FilaRutaFijaActiva {
  id_ruta_turistica: string | number;
  nombre_recorrido: string;
  id_municipio: string | number;
  nombre_municipio: string;
  id_estado: string | number;
  nombre_estado: string;
  duracion: string | number;
  nivel_dificultad: string;
}

interface FilaConteosGuia {
  total_experiencias: string | number;
  total_credenciales: string | number;
  total_reportes: string | number;
}

interface FilaTotal {
  total: string | number;
}

type EjecutorSql = Pick<EntityManager, 'query'>;

const ORDEN_GUIAS_SQL: Record<SortGuia, string> = {
  rtn: 'g.rtn',
  codigoLicencia: 'g.codigo_licencia',
  acreditacion: 'g.acreditacion',
  aniosTrayectoria: 'g.anios_trayectoria',
  tarifaHoraria: 'g.tarifa_horaria',
  totalRutas: 'COUNT(DISTINCT sr.id_ruta_turistica)',
  id: 'g.id_guia',
};

/**
 * Servicio de gestión de guías turísticos, atributos multivaluados, zonas (`trabaja`)
 * y adscripción a rutas (`sirve`, `[REQ-23]`, `[REQ-09]`, `D-31`).
 */
@Injectable()
export class GuiasService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async obtenerCatalogos(): Promise<CatalogosGuiasRespuesta> {
    const [especialidadesFilas, idiomasFilas, rutasFilas] = await Promise.all([
      this.dataSource.query<{ especialidad: string }[]>(
        'SELECT DISTINCT especialidad FROM guia_especialidad ORDER BY especialidad ASC',
      ),
      this.dataSource.query<{ idioma: string }[]>(
        'SELECT DISTINCT idioma FROM guia_idioma ORDER BY idioma ASC',
      ),
      this.dataSource.query<FilaRutaFijaActiva[]>(`
        SELECT rt.id_ruta_turistica,
               rt.nombre_recorrido,
               m.id_municipio,
               m.nombre_municipio,
               e.id_estado,
               e.nombre_estado,
               rt.duracion,
               rt.nivel_dificultad
        FROM ruta_turistica rt
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        WHERE rt.id_visitante_creador IS NULL
          AND rt.estado_ruta = 'activa'
        ORDER BY rt.nombre_recorrido ASC
      `),
    ]);

    const rutasFijasActivas: RutaFijaActivaItem[] = rutasFilas.map((r) => ({
      id: Number(r.id_ruta_turistica),
      nombreRecorrido: r.nombre_recorrido,
      idMunicipio: Number(r.id_municipio),
      nombreMunicipio: r.nombre_municipio,
      idEstado: Number(r.id_estado),
      nombreEstado: r.nombre_estado,
      duracion: Number(r.duracion),
      nivelDificultad: r.nivel_dificultad,
    }));

    return {
      especialidades: especialidadesFilas.map((f) => f.especialidad),
      idiomas: idiomasFilas.map((f) => f.idioma),
      rutasFijasActivas,
    };
  }

  async listarGuias(consulta: ConsultarGuiasDto): Promise<ResultadoPaginado<GuiaResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortGuia = consulta.sortBy ?? 'rtn';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    if (
      consulta.tarifaMin !== undefined &&
      consulta.tarifaMax !== undefined &&
      consulta.tarifaMin > consulta.tarifaMax
    ) {
      throw new BadRequestException('tarifaMin no puede ser mayor que tarifaMax.');
    }

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.especialidad) {
      params.push(consulta.especialidad);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM guia_especialidad ge_f
          WHERE ge_f.id_guia = g.id_guia
            AND LOWER(ge_f.especialidad) = LOWER($${params.length})
        )
      `);
    }

    if (consulta.idioma) {
      params.push(consulta.idioma);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM guia_idioma gi_f
          WHERE gi_f.id_guia = g.id_guia
            AND LOWER(gi_f.idioma) = LOWER($${params.length})
        )
      `);
    }

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM trabaja tr_e
          INNER JOIN municipio m_e ON m_e.id_municipio = tr_e.id_municipio
          WHERE tr_e.id_guia = g.id_guia
            AND m_e.id_estado = $${params.length}
        )
      `);
    }

    if (consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM trabaja tr_m
          WHERE tr_m.id_guia = g.id_guia
            AND tr_m.id_municipio = $${params.length}
        )
      `);
    }

    if (consulta.idRuta !== undefined) {
      params.push(consulta.idRuta);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM sirve sr_f
          WHERE sr_f.id_guia = g.id_guia
            AND sr_f.id_ruta_turistica = $${params.length}
        )
      `);
    }

    if (consulta.tarifaMin !== undefined) {
      params.push(consulta.tarifaMin);
      condiciones.push(`g.tarifa_horaria >= $${params.length}`);
    }

    if (consulta.tarifaMax !== undefined) {
      params.push(consulta.tarifaMax);
      condiciones.push(`g.tarifa_horaria <= $${params.length}`);
    }

    if (consulta.aniosMin !== undefined) {
      params.push(consulta.aniosMin);
      condiciones.push(`g.anios_trayectoria >= $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`(
        g.rtn ILIKE $${idx}
        OR g.codigo_licencia ILIKE $${idx}
        OR g.acreditacion ILIKE $${idx}
        OR EXISTS (
          SELECT 1 FROM guia_especialidad ge_q
          WHERE ge_q.id_guia = g.id_guia AND ge_q.especialidad ILIKE $${idx}
        )
        OR EXISTS (
          SELECT 1 FROM guia_idioma gi_q
          WHERE gi_q.id_guia = g.id_guia AND gi_q.idioma ILIKE $${idx}
        )
      )`);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM guia g ${whereSql}`,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    if (total === 0) {
      return paginar([], 0, { page, limit, sortBy, order });
    }

    const columnaOrden = ORDEN_GUIAS_SQL[sortBy] ?? ORDEN_GUIAS_SQL.rtn;
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaGuia[]>(
      `
        SELECT g.id_guia,
               g.id_perfil,
               g.rtn,
               g.codigo_licencia,
               g.acreditacion,
               g.anios_trayectoria,
               g.tarifa_horaria,
               COUNT(DISTINCT sr.id_ruta_turistica) AS total_rutas
        FROM guia g
        LEFT JOIN sirve sr ON sr.id_guia = g.id_guia
        ${whereSql}
        GROUP BY g.id_guia
        ORDER BY ${columnaOrden} ${order}, g.id_guia ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    const idsGuias = filas.map((f) => Number(f.id_guia));
    const relaciones = await this.cargarRelacionesEnLote(idsGuias);

    const data: GuiaResumen[] = filas.map((f) => {
      const id = Number(f.id_guia);
      return {
        id,
        idPerfil: Number(f.id_perfil),
        rtn: f.rtn,
        codigoLicencia: f.codigo_licencia,
        acreditacion: f.acreditacion,
        aniosTrayectoria: Number(f.anios_trayectoria),
        tarifaHoraria: Number(f.tarifa_horaria),
        especialidades: relaciones.especialidadesPorGuia.get(id) ?? [],
        idiomas: relaciones.idiomasPorGuia.get(id) ?? [],
        municipios: relaciones.municipiosPorGuia.get(id) ?? [],
        totalRutas: Number(f.total_rutas),
      };
    });

    return paginar(data, total, { page, limit, sortBy, order });
  }

  async obtenerGuia(id: number, ejecutor?: EjecutorSql): Promise<GuiaDetalle> {
    const db = ejecutor ?? this.dataSource;
    const filas = await db.query<FilaGuia[]>(
      `
        SELECT g.id_guia,
               g.id_perfil,
               g.rtn,
               g.codigo_licencia,
               g.acreditacion,
               g.anios_trayectoria,
               g.tarifa_horaria,
               COUNT(DISTINCT sr.id_ruta_turistica) AS total_rutas
        FROM guia g
        LEFT JOIN sirve sr ON sr.id_guia = g.id_guia
        WHERE g.id_guia = $1
        GROUP BY g.id_guia
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el guía turístico especificado.');
    }

    const fila = filas[0];
    const idPerfil = Number(fila.id_perfil);

    const [relaciones, rutasFilas, conteosFilas] = await Promise.all([
      this.cargarRelacionesEnLote([id], db),
      db.query<FilaRutaAsignada[]>(
        `
          SELECT rt.id_ruta_turistica,
                 rt.nombre_recorrido,
                 m.id_municipio,
                 m.nombre_municipio,
                 e.id_estado,
                 e.nombre_estado,
                 rt.duracion,
                 rt.nivel_dificultad,
                 rt.estado_ruta
          FROM sirve s
          INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = s.id_ruta_turistica
          INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          WHERE s.id_guia = $1
          ORDER BY rt.nombre_recorrido ASC
        `,
        [id],
      ),
      db.query<FilaConteosGuia[]>(
        `
          SELECT
            (SELECT COUNT(*) FROM experiencia_turistica et WHERE et.id_guia = $1) AS total_experiencias,
            (SELECT COUNT(*) FROM credencial_digital cd WHERE cd.id_perfil_valida = $2) AS total_credenciales,
            (SELECT COUNT(*) FROM reporte_ruta rr WHERE rr.id_perfil_genera = $2) AS total_reportes
        `,
        [id, idPerfil],
      ),
    ]);

    const municipios = relaciones.municipiosPorGuia.get(id) ?? [];
    const municipiosSet = new Set(municipios.map((m) => m.id));

    const rutasAsignadas: RutaAsignadaGuiaItem[] = rutasFilas.map((r) => {
      const idMunicipio = Number(r.id_municipio);
      return {
        id: Number(r.id_ruta_turistica),
        nombreRecorrido: r.nombre_recorrido,
        idMunicipio,
        nombreMunicipio: r.nombre_municipio,
        idEstado: Number(r.id_estado),
        nombreEstado: r.nombre_estado,
        duracion: Number(r.duracion),
        nivelDificultad: r.nivel_dificultad,
        estadoRuta: r.estado_ruta,
        coincideConZona: municipiosSet.has(idMunicipio),
      };
    });

    const conteosFila = conteosFilas[0];
    const conteos: ConteosGuia = {
      totalExperiencias: Number(conteosFila?.total_experiencias ?? 0),
      totalCredencialesValidadas: Number(conteosFila?.total_credenciales ?? 0),
      totalReportes: Number(conteosFila?.total_reportes ?? 0),
    };

    return {
      id,
      idPerfil,
      rtn: fila.rtn,
      codigoLicencia: fila.codigo_licencia,
      acreditacion: fila.acreditacion,
      aniosTrayectoria: Number(fila.anios_trayectoria),
      tarifaHoraria: Number(fila.tarifa_horaria),
      especialidades: relaciones.especialidadesPorGuia.get(id) ?? [],
      idiomas: relaciones.idiomasPorGuia.get(id) ?? [],
      municipios,
      totalRutas: rutasAsignadas.length,
      rutasAsignadas,
      conteos,
    };
  }

  async obtenerMiPerfil(idGuia: number): Promise<MiGuiaRespuesta> {
    const detalle = await this.obtenerGuia(idGuia);
    return {
      ...detalle,
      resumen: {
        totalZonas: detalle.municipios.length,
        totalRutasAsignadas: detalle.rutasAsignadas.length,
        totalExperiencias: detalle.conteos.totalExperiencias,
        totalCredencialesValidadas: detalle.conteos.totalCredencialesValidadas,
      },
    };
  }

  async crearGuia(dto: CrearGuiaDto): Promise<GuiaDetalle> {
    const especialidades = this.normalizarEtiquetas(dto.especialidades ?? []);
    const idiomas = this.normalizarEtiquetas(dto.idiomas ?? []);
    const municipiosIds = Array.from(new Set(dto.municipiosIds ?? []));
    const rutasIds = Array.from(new Set(dto.rutasIds ?? []));

    const idCreado = await this.dataSource.transaction(async (manager) => {
      await this.validarMunicipiosExistentes(municipiosIds, manager);
      await this.validarRutasFijasActivas(rutasIds, manager, municipiosIds);

      try {
        // La contraseña en `perfil` se almacena tal como llega (`D-21`), sin `trim()`.
        const filasPerfil = await manager.query<{ id_perfil: string | number }[]>(
          'INSERT INTO perfil (contrasena) VALUES ($1) RETURNING id_perfil',
          [dto.contrasena],
        );
        const idPerfil = Number(filasPerfil[0].id_perfil);

        const filasGuia = await manager.query<{ id_guia: string | number }[]>(
          `
            INSERT INTO guia (
              rtn,
              codigo_licencia,
              acreditacion,
              anios_trayectoria,
              tarifa_horaria,
              id_perfil
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id_guia
          `,
          [
            dto.rtn.trim(),
            dto.codigoLicencia.trim(),
            dto.acreditacion.trim(),
            dto.aniosTrayectoria,
            dto.tarifaHoraria,
            idPerfil,
          ],
        );
        const idGuia = Number(filasGuia[0].id_guia);

        await this.reemplazarEspecialidades(idGuia, especialidades, manager, false);
        await this.reemplazarIdiomas(idGuia, idiomas, manager, false);
        await this.reemplazarMunicipiosTrabaja(idGuia, municipiosIds, manager, false);
        await this.reemplazarRutasSirve(idGuia, rutasIds, manager, false);

        return idGuia;
      } catch (error) {
        this.traducirErrorPg(error);
        throw error;
      }
    });

    return this.obtenerGuia(idCreado);
  }

  async actualizarGuia(id: number, dto: ActualizarGuiaDto): Promise<GuiaDetalle> {
    await this.dataSource.transaction(async (manager) => {
      const actual = await this.obtenerIdentidadGuia(id, manager);

      const acreditacion = dto.acreditacion?.trim() ?? actual.acreditacion;
      const aniosTrayectoria = dto.aniosTrayectoria ?? actual.aniosTrayectoria;
      const tarifaHoraria = dto.tarifaHoraria ?? actual.tarifaHoraria;

      if (dto.municipiosIds !== undefined) {
        const nuevosMunicipios = Array.from(new Set(dto.municipiosIds));
        await this.validarMunicipiosExistentes(nuevosMunicipios, manager);
        await this.validarRetiroMunicipiosSinRutasEnSirve(id, nuevosMunicipios, manager);
      }

      try {
        await manager.query(
          `
            UPDATE guia
            SET acreditacion = $1,
                anios_trayectoria = $2,
                tarifa_horaria = $3
            WHERE id_guia = $4
          `,
          [acreditacion, aniosTrayectoria, tarifaHoraria, id],
        );

        if (dto.contrasena !== undefined) {
          await manager.query('UPDATE perfil SET contrasena = $1 WHERE id_perfil = $2', [
            dto.contrasena,
            actual.idPerfil,
          ]);
        }

        if (dto.especialidades !== undefined) {
          await this.reemplazarEspecialidades(
            id,
            this.normalizarEtiquetas(dto.especialidades),
            manager,
            true,
          );
        }

        if (dto.idiomas !== undefined) {
          await this.reemplazarIdiomas(
            id,
            this.normalizarEtiquetas(dto.idiomas),
            manager,
            true,
          );
        }

        if (dto.municipiosIds !== undefined) {
          await this.reemplazarMunicipiosTrabaja(
            id,
            Array.from(new Set(dto.municipiosIds)),
            manager,
            true,
          );
        }
      } catch (error) {
        this.traducirErrorPg(error);
        throw error;
      }
    });

    return this.obtenerGuia(id);
  }

  async actualizarMiPerfil(idGuia: number, dto: ActualizarGuiaDto): Promise<MiGuiaRespuesta> {
    await this.actualizarGuia(idGuia, dto);
    return this.obtenerMiPerfil(idGuia);
  }

  async eliminarGuia(id: number): Promise<MensajeEliminacionGuia> {
    const actual = await this.obtenerGuia(id);
    const { totalExperiencias, totalCredencialesValidadas, totalReportes } = actual.conteos;

    if (totalExperiencias > 0 || totalCredencialesValidadas > 0 || totalReportes > 0) {
      const partes: string[] = [];
      if (totalExperiencias > 0) partes.push(`${totalExperiencias} experiencia(s) promocional(es)`);
      if (totalCredencialesValidadas > 0) {
        partes.push(`${totalCredencialesValidadas} credencial(es) validada(s)`);
      }
      if (totalReportes > 0) partes.push(`${totalReportes} reporte(s) de incidencia`);
      throw new ConflictException(
        `No es posible eliminar al guía ${actual.rtn} porque tiene historial operativo asociado: ${partes.join(', ')}.`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.query('DELETE FROM trabaja WHERE id_guia = $1', [id]);
      await manager.query('DELETE FROM sirve WHERE id_guia = $1', [id]);
      await manager.query('DELETE FROM guia WHERE id_guia = $1', [id]);
      await manager.query('DELETE FROM perfil WHERE id_perfil = $1', [actual.idPerfil]);
    });

    return {
      mensaje: 'Guía turístico eliminado correctamente.',
      id,
    };
  }

  async listarRutasGuia(id: number): Promise<RutaAsignadaGuiaItem[]> {
    const detalle = await this.obtenerGuia(id);
    return detalle.rutasAsignadas;
  }

  async sincronizarRutasGuia(id: number, dto: SincronizarRutasGuiaDto): Promise<GuiaDetalle> {
    const rutasIds = Array.from(new Set(dto.rutasIds));

    await this.dataSource.transaction(async (manager) => {
      await this.obtenerIdentidadGuia(id, manager);
      const municipiosTrabaja = await this.obtenerMunicipiosTrabajaIds(id, manager);
      await this.validarRutasFijasActivas(rutasIds, manager, municipiosTrabaja);
      await this.reemplazarRutasSirve(id, rutasIds, manager, true);
    });

    return this.obtenerGuia(id);
  }

  async agregarRutaGuia(id: number, dto: AdscribirRutaGuiaDto): Promise<GuiaDetalle> {
    await this.dataSource.transaction(async (manager) => {
      await this.obtenerIdentidadGuia(id, manager);
      const municipiosTrabaja = await this.obtenerMunicipiosTrabajaIds(id, manager);
      await this.validarRutasFijasActivas([dto.idRuta], manager, municipiosTrabaja);

      try {
        await manager.query(
          'INSERT INTO sirve (id_guia, id_ruta_turistica) VALUES ($1, $2)',
          [id, dto.idRuta],
        );
      } catch (error) {
        if (esCodigoPg(error, '23505')) {
          throw new ConflictException('El guía ya se encuentra adscrito a la ruta indicada.');
        }
        throw error;
      }
    });

    return this.obtenerGuia(id);
  }

  async eliminarRutaGuia(id: number, idRuta: number): Promise<MensajeDesadscripcionRuta> {
    await this.obtenerIdentidadGuia(id, this.dataSource);

    const eliminadas = await this.dataSource.query<{ id_sirve: string | number }[]>(
      'DELETE FROM sirve WHERE id_guia = $1 AND id_ruta_turistica = $2 RETURNING id_sirve',
      [id, idRuta],
    );

    if (eliminadas.length === 0) {
      throw new NotFoundException('El guía no tiene adscripción registrada en la ruta indicada.');
    }

    return {
      mensaje: 'Adscripción a la ruta retirada correctamente.',
      idGuia: id,
      idRuta,
    };
  }

  private async obtenerIdentidadGuia(
    id: number,
    db: EjecutorSql,
  ): Promise<{
    id: number;
    idPerfil: number;
    acreditacion: string;
    aniosTrayectoria: number;
    tarifaHoraria: number;
  }> {
    const filas = await db.query<
      {
        id_guia: string | number;
        id_perfil: string | number;
        acreditacion: string;
        anios_trayectoria: string | number;
        tarifa_horaria: string | number;
      }[]
    >(
      `
        SELECT id_guia, id_perfil, acreditacion, anios_trayectoria, tarifa_horaria
        FROM guia
        WHERE id_guia = $1
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el guía turístico especificado.');
    }

    const f = filas[0];
    return {
      id: Number(f.id_guia),
      idPerfil: Number(f.id_perfil),
      acreditacion: f.acreditacion,
      aniosTrayectoria: Number(f.anios_trayectoria),
      tarifaHoraria: Number(f.tarifa_horaria),
    };
  }

  private async cargarRelacionesEnLote(
    idsGuias: number[],
    db: EjecutorSql = this.dataSource,
  ): Promise<{
    especialidadesPorGuia: Map<number, string[]>;
    idiomasPorGuia: Map<number, string[]>;
    municipiosPorGuia: Map<number, MunicipioGuiaItem[]>;
  }> {
    const especialidadesPorGuia = new Map<number, string[]>();
    const idiomasPorGuia = new Map<number, string[]>();
    const municipiosPorGuia = new Map<number, MunicipioGuiaItem[]>();

    if (idsGuias.length === 0) {
      return { especialidadesPorGuia, idiomasPorGuia, municipiosPorGuia };
    }

    const [espFilas, idiFilas, munFilas] = await Promise.all([
      db.query<FilaEspecialidad[]>(
        `
          SELECT id_guia, especialidad
          FROM guia_especialidad
          WHERE id_guia = ANY($1::numeric[])
          ORDER BY especialidad ASC
        `,
        [idsGuias],
      ),
      db.query<FilaIdioma[]>(
        `
          SELECT id_guia, idioma
          FROM guia_idioma
          WHERE id_guia = ANY($1::numeric[])
          ORDER BY idioma ASC
        `,
        [idsGuias],
      ),
      db.query<FilaMunicipioGuia[]>(
        `
          SELECT t.id_guia,
                 m.id_municipio,
                 m.nombre_municipio,
                 e.id_estado,
                 e.nombre_estado
          FROM trabaja t
          INNER JOIN municipio m ON m.id_municipio = t.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          WHERE t.id_guia = ANY($1::numeric[])
          ORDER BY e.nombre_estado ASC, m.nombre_municipio ASC
        `,
        [idsGuias],
      ),
    ]);

    for (const fila of espFilas) {
      const id = Number(fila.id_guia);
      const lista = especialidadesPorGuia.get(id) ?? [];
      lista.push(fila.especialidad);
      especialidadesPorGuia.set(id, lista);
    }

    for (const fila of idiFilas) {
      const id = Number(fila.id_guia);
      const lista = idiomasPorGuia.get(id) ?? [];
      lista.push(fila.idioma);
      idiomasPorGuia.set(id, lista);
    }

    for (const fila of munFilas) {
      const id = Number(fila.id_guia);
      const lista = municipiosPorGuia.get(id) ?? [];
      lista.push({
        id: Number(fila.id_municipio),
        nombre: fila.nombre_municipio,
        idEstado: Number(fila.id_estado),
        nombreEstado: fila.nombre_estado,
      });
      municipiosPorGuia.set(id, lista);
    }

    return { especialidadesPorGuia, idiomasPorGuia, municipiosPorGuia };
  }

  private normalizarEtiquetas(valores: string[]): string[] {
    const limpios = valores
      .map((v) => v.trim().toLowerCase())
      .filter((v) => v.length > 0);
    return Array.from(new Set(limpios));
  }

  private async validarMunicipiosExistentes(ids: number[], db: EjecutorSql): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const filas = await db.query<{ id_municipio: string | number }[]>(
      'SELECT id_municipio FROM municipio WHERE id_municipio = ANY($1::numeric[])',
      [ids],
    );
    if (filas.length !== ids.length) {
      throw new BadRequestException('Uno o más municipios indicados en trabaja no existen.');
    }
  }

  private async obtenerMunicipiosTrabajaIds(idGuia: number, db: EjecutorSql): Promise<number[]> {
    const filas = await db.query<{ id_municipio: string | number }[]>(
      'SELECT id_municipio FROM trabaja WHERE id_guia = $1',
      [idGuia],
    );
    return filas.map((f) => Number(f.id_municipio));
  }

  private async validarRetiroMunicipiosSinRutasEnSirve(
    idGuia: number,
    nuevosMunicipios: number[],
    db: EjecutorSql,
  ): Promise<void> {
    const previos = await this.obtenerMunicipiosTrabajaIds(idGuia, db);
    const nuevosSet = new Set(nuevosMunicipios);
    const retirados = previos.filter((m) => !nuevosSet.has(m));
    if (retirados.length === 0) {
      return;
    }

    const rutasAfectadas = await db.query<{ nombre_recorrido: string }[]>(
      `
        SELECT rt.nombre_recorrido
        FROM sirve s
        INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = s.id_ruta_turistica
        WHERE s.id_guia = $1
          AND rt.id_municipio = ANY($2::numeric[])
      `,
      [idGuia, retirados],
    );

    if (rutasAfectadas.length > 0) {
      const nombres = rutasAfectadas.map((r) => r.nombre_recorrido).join(', ');
      throw new ConflictException(
        `No puedes retirar un municipio de trabaja mientras el guía tenga rutas adscritas en él (${nombres}). Retira primero esas adscripciones en sirve.`,
      );
    }
  }

  private async validarRutasFijasActivas(
    ids: number[],
    db: EjecutorSql,
    municipiosPermitidos?: number[],
  ): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    if (municipiosPermitidos !== undefined && municipiosPermitidos.length === 0) {
      throw new BadRequestException(
        'El guía debe tener al menos un municipio asignado en trabaja antes de adscribirse a rutas.',
      );
    }

    const filas = await db.query<
      {
        id_ruta_turistica: string | number;
        id_municipio: string | number;
        estado_ruta: string;
        id_visitante_creador: string | number | null;
      }[]
    >(
      `
        SELECT id_ruta_turistica, id_municipio, estado_ruta, id_visitante_creador
        FROM ruta_turistica
        WHERE id_ruta_turistica = ANY($1::numeric[])
      `,
      [ids],
    );

    if (filas.length !== ids.length) {
      throw new NotFoundException('Una o más rutas seleccionadas no existen.');
    }

    const permitidosSet =
      municipiosPermitidos !== undefined ? new Set(municipiosPermitidos) : null;

    for (const ruta of filas) {
      if (ruta.id_visitante_creador !== null) {
        throw new BadRequestException(
          `La ruta #${Number(ruta.id_ruta_turistica)} es dinámica y no admite adscripción fija en sirve.`,
        );
      }
      if (ruta.estado_ruta !== 'activa') {
        throw new ConflictException(
          `La ruta #${Number(ruta.id_ruta_turistica)} está inactiva; solo pueden adscribirse rutas activas.`,
        );
      }
      if (permitidosSet !== null && !permitidosSet.has(Number(ruta.id_municipio))) {
        throw new BadRequestException(
          `La ruta #${Number(ruta.id_ruta_turistica)} pertenece a un municipio fuera de las zonas de operación (trabaja) del guía.`,
        );
      }
    }
  }

  private async reemplazarEspecialidades(
    idGuia: number,
    especialidades: string[],
    db: EjecutorSql,
    limpiarPrevias: boolean,
  ): Promise<void> {
    if (limpiarPrevias) {
      await db.query('DELETE FROM guia_especialidad WHERE id_guia = $1', [idGuia]);
    }
    for (const esp of especialidades) {
      await db.query(
        'INSERT INTO guia_especialidad (id_guia, especialidad) VALUES ($1, $2)',
        [idGuia, esp],
      );
    }
  }

  private async reemplazarIdiomas(
    idGuia: number,
    idiomas: string[],
    db: EjecutorSql,
    limpiarPrevias: boolean,
  ): Promise<void> {
    if (limpiarPrevias) {
      await db.query('DELETE FROM guia_idioma WHERE id_guia = $1', [idGuia]);
    }
    for (const idioma of idiomas) {
      await db.query('INSERT INTO guia_idioma (id_guia, idioma) VALUES ($1, $2)', [
        idGuia,
        idioma,
      ]);
    }
  }

  private async reemplazarMunicipiosTrabaja(
    idGuia: number,
    municipiosIds: number[],
    db: EjecutorSql,
    limpiarPrevios: boolean,
  ): Promise<void> {
    if (limpiarPrevios) {
      await db.query('DELETE FROM trabaja WHERE id_guia = $1', [idGuia]);
    }
    for (const idMunicipio of municipiosIds) {
      await db.query('INSERT INTO trabaja (id_guia, id_municipio) VALUES ($1, $2)', [
        idGuia,
        idMunicipio,
      ]);
    }
  }

  private async reemplazarRutasSirve(
    idGuia: number,
    rutasIds: number[],
    db: EjecutorSql,
    limpiarPrevias: boolean,
  ): Promise<void> {
    if (limpiarPrevias) {
      await db.query('DELETE FROM sirve WHERE id_guia = $1', [idGuia]);
    }
    for (const idRuta of rutasIds) {
      await db.query('INSERT INTO sirve (id_guia, id_ruta_turistica) VALUES ($1, $2)', [
        idGuia,
        idRuta,
      ]);
    }
  }

  private traducirErrorPg(error: unknown): void {
    if (esCodigoPg(error, '23505')) {
      const constraint = obtenerConstraintPg(error);
      if (constraint === 'uq_guia_clave') {
        throw new ConflictException(
          'Ya existe un guía turístico registrado con ese RTN y código de licencia.',
        );
      }
      throw new ConflictException('Ya existe un registro duplicado para el guía turístico.');
    }
  }
}
