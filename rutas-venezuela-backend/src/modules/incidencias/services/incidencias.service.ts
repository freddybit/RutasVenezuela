import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type {
  ActualizarIncidenciaPreliminarDto,
  CrearIncidenciaDto,
  ListarIncidenciasQueryDto,
  ProrrogarIncidenciaDto,
  SortIncidencia,
  VerificarIncidenciaDto,
} from '../dto/incidencia.dto.js';
import type {
  CatalogosIncidencias,
  EstadoOperativoIncidencia,
  HitoCatalogoIncidencia,
  IncidenciaDetalle,
  IncidenciaResumen,
  NivelSeveridadIncidencia,
  RolGeneradorIncidencia,
  ViaCatalogoIncidencia,
} from '../models/incidencia.model.js';

interface FilaIncidenciaResumen {
  id_reporte_ruta: string | number;
  numero_reporte: string | number;
  fecha_deteccion: Date | string;
  hora_deteccion: string;
  fecha_resolucion: Date | string | null;
  fecha_prorroga: Date | string | null;
  estado_operativo: EstadoOperativoIncidencia;
  nivel_severidad: NivelSeveridadIncidencia;
  id_hito: string | number | null;
  nombre_hito: string | null;
  id_infraestructura_fisica: string | number | null;
  codigo_via: string | null;
  tipo_via: string | null;
  esta_vencido: boolean;
  es_autor: boolean;
  en_mi_competencia: boolean;
}

interface FilaIncidenciaDetalle extends FilaIncidenciaResumen {
  narrativa_evento: string;
  justificacion_prorroga: string | null;
  estado_via: string | null;
  condicion_terreno: string | null;
  parroquia_hito: string | null;
  municipio_hito: string | null;
  estado_hito: string | null;
  id_perfil_genera: string | number;
  generador_rol: RolGeneradorIncidencia | 'desconocido';
  generador_nombre: string | null;
  id_ente_verifica: string | number | null;
  ente_verifica_nombre: string | null;
  id_ente_cierra: string | number | null;
  ente_cierra_nombre: string | null;
}

interface FilaIncidenciaBase {
  id_reporte_ruta: string | number;
  estado_operativo: EstadoOperativoIncidencia;
  id_perfil_genera: string | number;
  id_hito: string | number | null;
  id_infraestructura_fisica: string | number | null;
  fecha_deteccion: Date | string;
  fecha_resolucion: Date | string | null;
  fecha_prorroga: Date | string | null;
}

interface FilaTotal {
  total: string | number;
}

interface FilaIdPerfil {
  id_perfil: string | number;
}

interface FilaCompetencia {
  competente: boolean;
}

interface FilaExiste {
  existe: boolean;
}

interface FilaHitoCatalogo {
  id_hito: string | number;
  nombre_hito: string;
  estado_operativo: string;
  parroquia: string;
  municipio: string;
  estado: string;
}

interface FilaViaCatalogo {
  id_infraestructura_fisica: string | number;
  codigo_via: string;
  tipo_via: string;
  estado_via: string;
  condicion_terreno: string | null;
}

const ORDEN_INCIDENCIAS_SQL: Record<SortIncidencia, string> = {
  fechaDeteccion: 'rr.fecha_deteccion',
  numeroReporte: 'rr.numero_reporte',
  nivelSeveridad:
    "CASE rr.nivel_severidad WHEN 'crítico' THEN 3 WHEN 'medio' THEN 2 ELSE 1 END",
  estadoOperativo:
    "CASE rr.estado_operativo WHEN 'preliminar' THEN 1 WHEN 'activo' THEN 2 ELSE 3 END",
  fechaResolucion: 'COALESCE(rr.fecha_prorroga, rr.fecha_resolucion)',
  id: 'rr.id_reporte_ruta',
};

function expresionCompetenciaSql(idxEnte: number): string {
  return `(
    (rr.id_hito IS NOT NULL AND EXISTS (
      SELECT 1
        FROM competencia c_comp
       WHERE c_comp.id_ente_publico = $${idxEnte}
         AND c_comp.id_municipio = p.id_municipio
    ))
    OR
    (rr.id_infraestructura_fisica IS NOT NULL AND (
      NOT EXISTS (
        SELECT 1
          FROM se_despliega sd_none
         WHERE sd_none.id_infraestructura_fisica = rr.id_infraestructura_fisica
      )
      OR EXISTS (
        SELECT 1
          FROM se_despliega sd_comp
          JOIN ruta_turistica rt_comp ON rt_comp.id_ruta_turistica = sd_comp.id_ruta_turistica
          JOIN competencia c_via ON c_via.id_municipio = rt_comp.id_municipio
         WHERE sd_comp.id_infraestructura_fisica = rr.id_infraestructura_fisica
           AND c_via.id_ente_publico = $${idxEnte}
      )
    ))
  )`;
}

/**
 * Servicio de Reportes de Incidencias en Ruta (`[REQ-18]`, `[REQ-19]`, `[RR-38]`..`[RR-45]`, `D-33`).
 */
@Injectable()
export class IncidenciasService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async obtenerCatalogos(): Promise<CatalogosIncidencias> {
    const [hitosRows, viasRows] = await Promise.all([
      this.dataSource.query<FilaHitoCatalogo[]>(
        `SELECT h.id_hito,
                h.nombre_hito,
                h.estado_operativo,
                p.nombre_parroquia AS parroquia,
                m.nombre_municipio AS municipio,
                e.nombre_estado AS estado
           FROM hito h
           JOIN parroquia p ON p.id_parroquia = h.id_parroquia
           JOIN municipio m ON m.id_municipio = p.id_municipio
           JOIN estado e ON e.id_estado = m.id_estado
          ORDER BY h.nombre_hito ASC`,
      ),
      this.dataSource.query<FilaViaCatalogo[]>(
        `SELECT id_infraestructura_fisica,
                codigo_via,
                tipo_via,
                estado_via,
                condicion_terreno
           FROM infraestructura_fisica
          ORDER BY codigo_via ASC`,
      ),
    ]);

    const hitos: HitoCatalogoIncidencia[] = hitosRows.map((row) => ({
      id: Number(row.id_hito),
      nombreHito: row.nombre_hito,
      estadoOperativo: row.estado_operativo,
      parroquia: row.parroquia,
      municipio: row.municipio,
      estado: row.estado,
    }));

    const vias: ViaCatalogoIncidencia[] = viasRows.map((row) => ({
      id: Number(row.id_infraestructura_fisica),
      codigoVia: row.codigo_via,
      tipoVia: row.tipo_via,
      estadoVia: row.estado_via,
      condicionTerreno: row.condicion_terreno,
    }));

    return { hitos, vias };
  }

  async listar(
    consulta: ListarIncidenciasQueryDto,
    usuario: UsuarioSesion,
  ): Promise<ResultadoPaginado<IncidenciaResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortIncidencia = consulta.sortBy ?? 'fechaDeteccion';
    const order = consulta.order ?? 'DESC';
    const offset = (page - 1) * limit;

    if (consulta.competencia === 'mia' && usuario.rol !== Rol.ENTE_PUBLICO) {
      throw new ForbiddenException(
        'El filtro competencia=mia es exclusivo del rol ente_publico.',
      );
    }

    const idPerfilUsuario = await this.resolverIdPerfilOpcional(usuario);

    const condiciones: string[] = [];
    const filterParams: unknown[] = [];

    if (consulta.estadoOperativo) {
      filterParams.push(consulta.estadoOperativo);
      condiciones.push(`rr.estado_operativo = $${filterParams.length}`);
    }

    if (consulta.nivelSeveridad) {
      filterParams.push(consulta.nivelSeveridad);
      condiciones.push(`rr.nivel_severidad = $${filterParams.length}`);
    }

    if (consulta.tipoAfectado === 'hito') {
      condiciones.push(`rr.id_hito IS NOT NULL`);
    } else if (consulta.tipoAfectado === 'via') {
      condiciones.push(`rr.id_infraestructura_fisica IS NOT NULL`);
    }

    if (consulta.idHito !== undefined) {
      filterParams.push(consulta.idHito);
      condiciones.push(`rr.id_hito = $${filterParams.length}`);
    }

    if (consulta.idInfraestructuraFisica !== undefined) {
      filterParams.push(consulta.idInfraestructuraFisica);
      condiciones.push(`rr.id_infraestructura_fisica = $${filterParams.length}`);
    }

    if (consulta.desde) {
      filterParams.push(consulta.desde);
      condiciones.push(`CAST(rr.fecha_deteccion AS DATE) >= CAST($${filterParams.length} AS DATE)`);
    }

    if (consulta.hasta) {
      filterParams.push(consulta.hasta);
      condiciones.push(`CAST(rr.fecha_deteccion AS DATE) <= CAST($${filterParams.length} AS DATE)`);
    }

    if (consulta.soloMios === 'true') {
      if (idPerfilUsuario === null) {
        condiciones.push('FALSE');
      } else {
        filterParams.push(idPerfilUsuario);
        condiciones.push(`rr.id_perfil_genera = $${filterParams.length}`);
      }
    }

    if (consulta.competencia === 'mia') {
      filterParams.push(usuario.id);
      condiciones.push(expresionCompetenciaSql(filterParams.length));
    }

    if (consulta.vencidos === 'true') {
      condiciones.push(
        `(rr.estado_operativo = 'activo' AND CAST(COALESCE(rr.fecha_prorroga, rr.fecha_resolucion) AS DATE) < CURRENT_DATE)`,
      );
    } else if (consulta.vencidos === 'false') {
      condiciones.push(
        `NOT (rr.estado_operativo = 'activo' AND CAST(COALESCE(rr.fecha_prorroga, rr.fecha_resolucion) AS DATE) < CURRENT_DATE)`,
      );
    }

    if (consulta.q) {
      filterParams.push(`%${consulta.q}%`);
      const idx = filterParams.length;
      condiciones.push(
        `(CAST(rr.numero_reporte AS TEXT) ILIKE $${idx}
          OR rr.narrativa_evento ILIKE $${idx}
          OR COALESCE(h.nombre_hito, '') ILIKE $${idx}
          OR COALESCE(inf.codigo_via, '') ILIKE $${idx}
          OR COALESCE(inf.tipo_via, '') ILIKE $${idx})`,
      );
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';
    const ordenSql = ORDEN_INCIDENCIAS_SQL[sortBy] ?? ORDEN_INCIDENCIAS_SQL.fechaDeteccion;

    const totalRows = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*)::int AS total
         FROM reporte_ruta rr
         LEFT JOIN hito h ON h.id_hito = rr.id_hito
         LEFT JOIN parroquia p ON p.id_parroquia = h.id_parroquia
         LEFT JOIN infraestructura_fisica inf
           ON inf.id_infraestructura_fisica = rr.id_infraestructura_fisica
         ${whereSql}`,
      filterParams,
    );
    const total = Number(totalRows[0]?.total ?? 0);

    const selectParams = [...filterParams];

    let exprEsAutor = 'FALSE';
    if (idPerfilUsuario !== null) {
      selectParams.push(idPerfilUsuario);
      exprEsAutor = `(rr.id_perfil_genera = $${selectParams.length})`;
    }

    let exprCompetencia = 'FALSE';
    if (usuario.rol === Rol.ENTE_PUBLICO) {
      selectParams.push(usuario.id);
      exprCompetencia = expresionCompetenciaSql(selectParams.length);
    }

    selectParams.push(limit, offset);
    const idxLimit = selectParams.length - 1;
    const idxOffset = selectParams.length;

    const rows = await this.dataSource.query<FilaIncidenciaResumen[]>(
      `SELECT rr.id_reporte_ruta,
              rr.numero_reporte,
              rr.fecha_deteccion,
              TO_CHAR(rr.hora_deteccion, 'HH24:MI') AS hora_deteccion,
              rr.fecha_resolucion,
              rr.fecha_prorroga,
              rr.estado_operativo,
              rr.nivel_severidad,
              rr.id_hito,
              h.nombre_hito,
              rr.id_infraestructura_fisica,
              inf.codigo_via,
              inf.tipo_via,
              (rr.estado_operativo = 'activo'
                AND CAST(COALESCE(rr.fecha_prorroga, rr.fecha_resolucion) AS DATE) < CURRENT_DATE) AS esta_vencido,
              ${exprEsAutor} AS es_autor,
              ${exprCompetencia} AS en_mi_competencia
         FROM reporte_ruta rr
         LEFT JOIN hito h ON h.id_hito = rr.id_hito
         LEFT JOIN parroquia p ON p.id_parroquia = h.id_parroquia
         LEFT JOIN infraestructura_fisica inf
           ON inf.id_infraestructura_fisica = rr.id_infraestructura_fisica
         ${whereSql}
        ORDER BY ${ordenSql} ${order}, rr.id_reporte_ruta DESC
        LIMIT $${idxLimit} OFFSET $${idxOffset}`,
      selectParams,
    );

    return paginar(
      rows.map((row) => this.mapearResumen(row)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async obtenerPorId(id: number, usuario: UsuarioSesion): Promise<IncidenciaDetalle> {
    const idPerfilUsuario = await this.resolverIdPerfilOpcional(usuario);

    const params: unknown[] = [id];

    let exprEsAutor = 'FALSE';
    if (idPerfilUsuario !== null) {
      params.push(idPerfilUsuario);
      exprEsAutor = `(rr.id_perfil_genera = $${params.length})`;
    }

    let exprCompetencia = 'FALSE';
    if (usuario.rol === Rol.ENTE_PUBLICO) {
      params.push(usuario.id);
      exprCompetencia = expresionCompetenciaSql(params.length);
    }

    const rows = await this.dataSource.query<FilaIncidenciaDetalle[]>(
      `SELECT rr.id_reporte_ruta,
              rr.numero_reporte,
              rr.fecha_deteccion,
              TO_CHAR(rr.hora_deteccion, 'HH24:MI') AS hora_deteccion,
              rr.fecha_resolucion,
              rr.fecha_prorroga,
              rr.justificacion_prorroga,
              rr.narrativa_evento,
              rr.estado_operativo,
              rr.nivel_severidad,
              rr.id_hito,
              h.nombre_hito,
              p.nombre_parroquia AS parroquia_hito,
              m.nombre_municipio AS municipio_hito,
              e.nombre_estado AS estado_hito,
              rr.id_infraestructura_fisica,
              inf.codigo_via,
              inf.tipo_via,
              inf.estado_via,
              inf.condicion_terreno,
              rr.id_perfil_genera,
              CASE
                WHEN vg.id_visitante IS NOT NULL THEN 'visitante'
                WHEN gg.id_guia IS NOT NULL THEN 'guia'
                WHEN eg.id_ente_publico IS NOT NULL THEN 'ente_publico'
                ELSE 'desconocido'
              END AS generador_rol,
              COALESCE(
                NULLIF(TRIM(CONCAT(vg.nombres, ' ', vg.apellidos)), ''),
                NULLIF(TRIM(gg.acreditacion), ''),
                eg.denominacion,
                'Perfil registrado'
              ) AS generador_nombre,
              rr.id_ente_verifica,
              ev.denominacion AS ente_verifica_nombre,
              rr.id_ente_cierra,
              ec.denominacion AS ente_cierra_nombre,
              (rr.estado_operativo = 'activo'
                AND CAST(COALESCE(rr.fecha_prorroga, rr.fecha_resolucion) AS DATE) < CURRENT_DATE) AS esta_vencido,
              ${exprEsAutor} AS es_autor,
              ${exprCompetencia} AS en_mi_competencia
         FROM reporte_ruta rr
         LEFT JOIN hito h ON h.id_hito = rr.id_hito
         LEFT JOIN parroquia p ON p.id_parroquia = h.id_parroquia
         LEFT JOIN municipio m ON m.id_municipio = p.id_municipio
         LEFT JOIN estado e ON e.id_estado = m.id_estado
         LEFT JOIN infraestructura_fisica inf
           ON inf.id_infraestructura_fisica = rr.id_infraestructura_fisica
         LEFT JOIN visitante vg ON vg.id_perfil = rr.id_perfil_genera
         LEFT JOIN guia gg ON gg.id_perfil = rr.id_perfil_genera
         LEFT JOIN ente_publico eg ON eg.id_perfil = rr.id_perfil_genera
         LEFT JOIN ente_publico ev ON ev.id_ente_publico = rr.id_ente_verifica
         LEFT JOIN ente_publico ec ON ec.id_ente_publico = rr.id_ente_cierra
        WHERE rr.id_reporte_ruta = $1`,
      params,
    );

    const row = rows[0];
    if (!row) {
      throw new NotFoundException(`Incidencia con ID ${id} no encontrada.`);
    }

    return this.mapearDetalle(row);
  }

  async crear(dto: CrearIncidenciaDto, usuario: UsuarioSesion): Promise<IncidenciaDetalle> {
    const tieneHito = dto.idHito !== undefined && dto.idHito !== null;
    const tieneVia =
      dto.idInfraestructuraFisica !== undefined && dto.idInfraestructuraFisica !== null;

    if (tieneHito === tieneVia) {
      throw new BadRequestException(
        'Debe especificar exactamente un elemento afectado: idHito o idInfraestructuraFisica [RR-39].',
      );
    }

    const idPerfilGenera = await this.resolverIdPerfilObligatorio(usuario);

    if (tieneHito) {
      const hitoRows = await this.dataSource.query<FilaExiste[]>(
        `SELECT EXISTS (SELECT 1 FROM hito WHERE id_hito = $1) AS existe`,
        [dto.idHito],
      );
      if (!hitoRows[0]?.existe) {
        throw new NotFoundException(`Hito con ID ${dto.idHito} no encontrado.`);
      }
    } else {
      const viaRows = await this.dataSource.query<FilaExiste[]>(
        `SELECT EXISTS (
           SELECT 1 FROM infraestructura_fisica WHERE id_infraestructura_fisica = $1
         ) AS existe`,
        [dto.idInfraestructuraFisica],
      );
      if (!viaRows[0]?.existe) {
        throw new NotFoundException(
          `Tramo de vía con ID ${dto.idInfraestructuraFisica} no encontrado.`,
        );
      }
    }

    const { fechaDeteccionSql, horaDeteccionSql } = this.resolverFechaHoraDeteccion(
      dto.fechaDeteccion,
      dto.horaDeteccion,
    );

    let estadoOperativo: EstadoOperativoIncidencia = 'preliminar';
    let idEnteVerifica: number | null = null;
    let fechaResolucionSql: string | null = null;

    if (usuario.rol === Rol.ENTE_PUBLICO) {
      await this.asegurarCompetenciaEnte(
        usuario.id,
        dto.idHito ?? null,
        dto.idInfraestructuraFisica ?? null,
      );

      if (!dto.fechaResolucion) {
        throw new BadRequestException(
          'Un ente público debe indicar fechaResolucion al registrar una incidencia activa [RR-42].',
        );
      }

      fechaResolucionSql = this.normalizarTimestampLimite(dto.fechaResolucion, 'fechaResolucion');
      this.validarFechaLimiteContraDeteccionYHoy(
        fechaResolucionSql,
        fechaDeteccionSql,
        'fechaResolucion',
      );

      estadoOperativo = 'activo';
      idEnteVerifica = usuario.id;
    }

    const insertRows = await this.dataSource.query<{ id_reporte_ruta: string | number }[]>(
      `INSERT INTO reporte_ruta (
         fecha_deteccion,
         hora_deteccion,
         fecha_resolucion,
         narrativa_evento,
         estado_operativo,
         nivel_severidad,
         id_perfil_genera,
         id_hito,
         id_infraestructura_fisica,
         id_ente_verifica
       )
       VALUES ($1::timestamp, $2::time(0), $3::timestamp, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id_reporte_ruta`,
      [
        fechaDeteccionSql,
        horaDeteccionSql,
        fechaResolucionSql,
        dto.narrativaEvento.trim(),
        estadoOperativo,
        dto.nivelSeveridad,
        idPerfilGenera,
        dto.idHito ?? null,
        dto.idInfraestructuraFisica ?? null,
        idEnteVerifica,
      ],
    );

    return this.obtenerPorId(Number(insertRows[0].id_reporte_ruta), usuario);
  }

  async actualizarPreliminar(
    id: number,
    dto: ActualizarIncidenciaPreliminarDto,
    usuario: UsuarioSesion,
  ): Promise<IncidenciaDetalle> {
    if (dto.narrativaEvento === undefined && dto.nivelSeveridad === undefined) {
      throw new BadRequestException(
        'Debe indicar al menos narrativaEvento o nivelSeveridad para actualizar el reporte preliminar.',
      );
    }

    const reporte = await this.obtenerBasePorId(id);

    if (reporte.estado_operativo !== 'preliminar') {
      throw new ConflictException(
        'Solo es posible editar reportes mientras permanezcan en estado preliminar.',
      );
    }

    const idPerfilUsuario = await this.resolverIdPerfilOpcional(usuario);
    if (idPerfilUsuario === null || Number(reporte.id_perfil_genera) !== idPerfilUsuario) {
      throw new ForbiddenException(
        'Solo el autor original puede editar un reporte en estado preliminar.',
      );
    }

    await this.dataSource.query(
      `UPDATE reporte_ruta
          SET narrativa_evento = COALESCE($1, narrativa_evento),
              nivel_severidad = COALESCE($2, nivel_severidad)
        WHERE id_reporte_ruta = $3`,
      [
        dto.narrativaEvento !== undefined ? dto.narrativaEvento.trim() : null,
        dto.nivelSeveridad ?? null,
        id,
      ],
    );

    return this.obtenerPorId(id, usuario);
  }

  async verificar(
    id: number,
    dto: VerificarIncidenciaDto,
    usuario: UsuarioSesion,
  ): Promise<IncidenciaDetalle> {
    const reporte = await this.obtenerBasePorId(id);

    if (reporte.estado_operativo !== 'preliminar') {
      throw new ConflictException(
        `Solo se pueden verificar reportes en estado preliminar (estado actual: ${reporte.estado_operativo}).`,
      );
    }

    await this.asegurarCompetenciaEnte(
      usuario.id,
      reporte.id_hito !== null ? Number(reporte.id_hito) : null,
      reporte.id_infraestructura_fisica !== null
        ? Number(reporte.id_infraestructura_fisica)
        : null,
    );

    const fechaResolucionSql = this.normalizarTimestampLimite(
      dto.fechaResolucion,
      'fechaResolucion',
    );
    this.validarFechaLimiteContraDeteccionYHoy(
      fechaResolucionSql,
      this.formatearFechaHoraIso(reporte.fecha_deteccion),
      'fechaResolucion',
    );

    await this.dataSource.query(
      `UPDATE reporte_ruta
          SET estado_operativo = 'activo',
              id_ente_verifica = $1,
              fecha_resolucion = $2::timestamp,
              nivel_severidad = COALESCE($3, nivel_severidad)
        WHERE id_reporte_ruta = $4`,
      [usuario.id, fechaResolucionSql, dto.nivelSeveridad ?? null, id],
    );

    return this.obtenerPorId(id, usuario);
  }

  async prorrogar(
    id: number,
    dto: ProrrogarIncidenciaDto,
    usuario: UsuarioSesion,
  ): Promise<IncidenciaDetalle> {
    const reporte = await this.obtenerBasePorId(id);

    if (reporte.estado_operativo !== 'activo') {
      throw new ConflictException(
        `Solo se pueden prorrogar reportes en estado activo (estado actual: ${reporte.estado_operativo}).`,
      );
    }

    if (!reporte.fecha_resolucion) {
      throw new ConflictException(
        'El reporte activo no posee fecha de resolución base para registrar prórroga [RR-41].',
      );
    }

    await this.asegurarCompetenciaEnte(
      usuario.id,
      reporte.id_hito !== null ? Number(reporte.id_hito) : null,
      reporte.id_infraestructura_fisica !== null
        ? Number(reporte.id_infraestructura_fisica)
        : null,
    );

    const fechaProrrogaSql = this.normalizarTimestampLimite(dto.fechaProrroga, 'fechaProrroga');
    const msProrroga = Date.parse(fechaProrrogaSql.replace(' ', 'T'));
    const fechaResBase = this.formatearFechaHoraIso(reporte.fecha_resolucion);
    const msResolucion = Date.parse(fechaResBase.replace(' ', 'T'));

    if (msProrroga <= msResolucion) {
      throw new BadRequestException(
        'La fecha de prórroga debe ser estrictamente posterior a la fecha de resolución [RR-41].',
      );
    }

    if (reporte.fecha_prorroga) {
      const fechaProrrogaAnterior = this.formatearFechaHoraIso(reporte.fecha_prorroga);
      const msProrrogaAnterior = Date.parse(fechaProrrogaAnterior.replace(' ', 'T'));
      if (msProrroga <= msProrrogaAnterior) {
        throw new BadRequestException(
          'La nueva fecha de prórroga debe ser posterior a la prórroga vigente.',
        );
      }
    }

    if (fechaProrrogaSql.slice(0, 10) < this.obtenerHoyIso()) {
      throw new BadRequestException(
        'La fecha de prórroga debe ser igual o posterior a la fecha actual [RR-42].',
      );
    }

    await this.dataSource.query(
      `UPDATE reporte_ruta
          SET fecha_prorroga = $1::timestamp,
              justificacion_prorroga = $2
        WHERE id_reporte_ruta = $3`,
      [fechaProrrogaSql, dto.justificacionProrroga.trim(), id],
    );

    return this.obtenerPorId(id, usuario);
  }

  async cerrar(id: number, usuario: UsuarioSesion): Promise<IncidenciaDetalle> {
    const reporte = await this.obtenerBasePorId(id);

    if (reporte.estado_operativo === 'resuelto') {
      throw new ConflictException('El reporte ya se encuentra en estado resuelto.');
    }

    await this.asegurarCompetenciaEnte(
      usuario.id,
      reporte.id_hito !== null ? Number(reporte.id_hito) : null,
      reporte.id_infraestructura_fisica !== null
        ? Number(reporte.id_infraestructura_fisica)
        : null,
    );

    await this.dataSource.query(
      `UPDATE reporte_ruta
          SET estado_operativo = 'resuelto',
              id_ente_cierra = $1,
              id_ente_verifica = COALESCE(id_ente_verifica, $1),
              fecha_resolucion = COALESCE(fecha_resolucion, GREATEST(fecha_deteccion, LOCALTIMESTAMP))
        WHERE id_reporte_ruta = $2`,
      [usuario.id, id],
    );

    return this.obtenerPorId(id, usuario);
  }

  private async obtenerBasePorId(id: number): Promise<FilaIncidenciaBase> {
    const rows = await this.dataSource.query<FilaIncidenciaBase[]>(
      `SELECT id_reporte_ruta,
              estado_operativo,
              id_perfil_genera,
              id_hito,
              id_infraestructura_fisica,
              fecha_deteccion,
              fecha_resolucion,
              fecha_prorroga
         FROM reporte_ruta
        WHERE id_reporte_ruta = $1`,
      [id],
    );
    const reporte = rows[0];
    if (!reporte) {
      throw new NotFoundException(`Incidencia con ID ${id} no encontrada.`);
    }
    return reporte;
  }

  private async resolverIdPerfilOpcional(usuario: UsuarioSesion): Promise<number | null> {
    if (usuario.rol === Rol.VISITANTE) {
      const rows = await this.dataSource.query<FilaIdPerfil[]>(
        `SELECT id_perfil FROM visitante WHERE id_visitante = $1`,
        [usuario.id],
      );
      return rows[0] ? Number(rows[0].id_perfil) : null;
    }

    if (usuario.rol === Rol.GUIA) {
      const rows = await this.dataSource.query<FilaIdPerfil[]>(
        `SELECT id_perfil FROM guia WHERE id_guia = $1`,
        [usuario.id],
      );
      return rows[0] ? Number(rows[0].id_perfil) : null;
    }

    if (usuario.rol === Rol.ENTE_PUBLICO) {
      const rows = await this.dataSource.query<FilaIdPerfil[]>(
        `SELECT id_perfil FROM ente_publico WHERE id_ente_publico = $1`,
        [usuario.id],
      );
      return rows[0] ? Number(rows[0].id_perfil) : null;
    }

    return null;
  }

  private async resolverIdPerfilObligatorio(usuario: UsuarioSesion): Promise<number> {
    const idPerfil = await this.resolverIdPerfilOpcional(usuario);
    if (idPerfil === null) {
      throw new ForbiddenException(
        'Solo visitantes, guías turísticos o entes públicos pueden generar reportes de incidencias [RR-43].',
      );
    }
    return idPerfil;
  }

  private async asegurarCompetenciaEnte(
    idEnte: number,
    idHito: number | null,
    idInfraestructuraFisica: number | null,
  ): Promise<void> {
    let rows: FilaCompetencia[];
    if (idHito !== null) {
      rows = await this.dataSource.query<FilaCompetencia[]>(
        `SELECT EXISTS (
           SELECT 1
             FROM hito h
             JOIN parroquia p ON p.id_parroquia = h.id_parroquia
             JOIN competencia c ON c.id_municipio = p.id_municipio
            WHERE h.id_hito = $1
              AND c.id_ente_publico = $2
         ) AS competente`,
        [idHito, idEnte],
      );
    } else {
      rows = await this.dataSource.query<FilaCompetencia[]>(
        `SELECT (
           NOT EXISTS (
             SELECT 1
               FROM se_despliega sd_none
              WHERE sd_none.id_infraestructura_fisica = $1
           )
           OR EXISTS (
             SELECT 1
               FROM se_despliega sd
               JOIN ruta_turistica rt ON rt.id_ruta_turistica = sd.id_ruta_turistica
               JOIN competencia c ON c.id_municipio = rt.id_municipio
              WHERE sd.id_infraestructura_fisica = $1
                AND c.id_ente_publico = $2
           )
         ) AS competente`,
        [idInfraestructuraFisica, idEnte],
      );
    }

    if (!rows[0]?.competente) {
      throw new ForbiddenException(
        'No tienes competencia territorial sobre el elemento afectado por esta incidencia.',
      );
    }
  }

  private resolverFechaHoraDeteccion(
    fechaInput?: string,
    horaInput?: string,
  ): { fechaDeteccionSql: string; horaDeteccionSql: string } {
    const ahora = new Date();
    const horaActual = `${String(ahora.getHours()).padStart(2, '0')}:${String(
      ahora.getMinutes(),
    ).padStart(2, '0')}:00`;
    const horaDeteccionSql = horaInput
      ? this.normalizarHora(horaInput)
      : fechaInput && fechaInput.length > 10
        ? this.extraerHoraDeTimestamp(fechaInput, horaActual)
        : horaActual;

    let fechaDeteccionSql: string;
    if (!fechaInput) {
      fechaDeteccionSql = `${this.obtenerHoyIso()} ${horaDeteccionSql}`;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(fechaInput)) {
      fechaDeteccionSql = `${fechaInput} ${horaDeteccionSql}`;
    } else {
      fechaDeteccionSql = this.normalizarTimestampLimite(fechaInput, 'fechaDeteccion');
    }

    return { fechaDeteccionSql, horaDeteccionSql };
  }

  private normalizarHora(hora: string): string {
    const limpia = hora.trim();
    return limpia.length === 5 ? `${limpia}:00` : limpia;
  }

  private extraerHoraDeTimestamp(valor: string, respaldo: string): string {
    const match = valor.match(/[T ](\d{2}:\d{2}(?::\d{2})?)/);
    if (!match) {
      return respaldo;
    }
    return this.normalizarHora(match[1]);
  }

  private normalizarTimestampLimite(valor: string, campo: string): string {
    const limpio = valor.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
      const parsed = Date.parse(`${limpio}T00:00:00`);
      if (Number.isNaN(parsed)) {
        throw new BadRequestException(`${campo} no es una fecha válida.`);
      }
      return `${limpio} 23:59:59`;
    }

    const parsed = Date.parse(limpio);
    if (Number.isNaN(parsed)) {
      throw new BadRequestException(`${campo} no es una fecha/hora válida.`);
    }

    const d = new Date(parsed);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
      d.getMinutes(),
    ).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  }

  private validarFechaLimiteContraDeteccionYHoy(
    fechaLimiteSql: string,
    fechaDeteccionSql: string,
    campo: string,
  ): void {
    const msLimite = Date.parse(fechaLimiteSql.replace(' ', 'T'));
    const msDeteccion = Date.parse(fechaDeteccionSql.replace(' ', 'T'));

    if (msLimite < msDeteccion) {
      throw new BadRequestException(
        `${campo} no puede ser anterior a la fecha de detección del reporte [RR-40].`,
      );
    }

    if (fechaLimiteSql.slice(0, 10) < this.obtenerHoyIso()) {
      throw new BadRequestException(
        `${campo} debe ser igual o posterior a la fecha actual para activar un reporte [RR-42].`,
      );
    }
  }

  private obtenerHoyIso(): string {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(
      hoy.getDate(),
    ).padStart(2, '0')}`;
  }

  private formatearFechaHoraIso(valor: Date | string): string {
    if (valor instanceof Date) {
      return `${valor.getFullYear()}-${String(valor.getMonth() + 1).padStart(2, '0')}-${String(
        valor.getDate(),
      ).padStart(2, '0')} ${String(valor.getHours()).padStart(2, '0')}:${String(
        valor.getMinutes(),
      ).padStart(2, '0')}:${String(valor.getSeconds()).padStart(2, '0')}`;
    }
    const texto = String(valor).trim();
    const parsed = Date.parse(texto);
    if (!Number.isNaN(parsed) && texto.includes('T')) {
      return this.formatearFechaHoraIso(new Date(parsed));
    }
    return texto.slice(0, 19);
  }

  private formatearFechaIsoOpcional(valor: Date | string | null): string | null {
    if (valor === null || valor === undefined) {
      return null;
    }
    return this.formatearFechaHoraIso(valor);
  }

  private mapearResumen(row: FilaIncidenciaResumen): IncidenciaResumen {
    const idHito = row.id_hito !== null ? Number(row.id_hito) : null;
    const idInfraestructuraFisica =
      row.id_infraestructura_fisica !== null ? Number(row.id_infraestructura_fisica) : null;

    return {
      id: Number(row.id_reporte_ruta),
      numeroReporte: Number(row.numero_reporte),
      fechaDeteccion: this.formatearFechaHoraIso(row.fecha_deteccion),
      horaDeteccion: String(row.hora_deteccion).slice(0, 5),
      fechaResolucion: this.formatearFechaIsoOpcional(row.fecha_resolucion),
      fechaProrroga: this.formatearFechaIsoOpcional(row.fecha_prorroga),
      estadoOperativo: row.estado_operativo,
      nivelSeveridad: row.nivel_severidad,
      tipoAfectado: idHito !== null ? 'hito' : 'via',
      idHito,
      nombreHito: row.nombre_hito,
      idInfraestructuraFisica,
      codigoVia: row.codigo_via,
      tipoVia: row.tipo_via,
      estaVencido: Boolean(row.esta_vencido),
      esAutor: Boolean(row.es_autor),
      enMiCompetencia: Boolean(row.en_mi_competencia),
    };
  }

  private mapearDetalle(row: FilaIncidenciaDetalle): IncidenciaDetalle {
    return {
      ...this.mapearResumen(row),
      narrativaEvento: row.narrativa_evento,
      justificacionProrroga: row.justificacion_prorroga,
      estadoVia: row.estado_via,
      condicionTerreno: row.condicion_terreno,
      parroquiaHito: row.parroquia_hito,
      municipioHito: row.municipio_hito,
      estadoHito: row.estado_hito,
      generador: {
        idPerfil: Number(row.id_perfil_genera),
        rol: row.generador_rol,
        nombre: row.generador_nombre ?? 'Perfil registrado',
      },
      enteVerifica:
        row.id_ente_verifica !== null
          ? {
              id: Number(row.id_ente_verifica),
              nombre: row.ente_verifica_nombre ?? 'Ente público',
            }
          : null,
      enteCierra:
        row.id_ente_cierra !== null
          ? {
              id: Number(row.id_ente_cierra),
              nombre: row.ente_cierra_nombre ?? 'Ente público',
            }
          : null,
    };
  }
}
