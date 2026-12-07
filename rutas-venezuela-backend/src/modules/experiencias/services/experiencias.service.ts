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
import type {
  ActualizarExperienciaDto,
  ConsultarExperienciasDto,
  ConsultarPromocionesVigentesDto,
  CrearExperienciaDto,
  SortExperiencia,
  SortPromocionVigente,
} from '../dto/experiencia.dto.js';
import type {
  CatalogosExperienciasRespuesta,
  EstadoVigencia,
  ExperienciaDetalle,
  ExperienciaResumen,
  HitoIncluidoDetalle,
  MensajeEliminacionExperiencia,
} from '../models/experiencia.model.js';

interface FilaExperiencia {
  id_experiencia_turistica: string | number;
  titulo: string;
  descripcion: string | null;
  fecha_activacion: Date | string;
  fecha_vencimiento: Date | string;
  estado_vigencia: EstadoVigencia;
  precio_total: string | number;
  cupo_maximo_por_grupo: string | number;
  porcentaje_descuento: string | number;
  codigo_promocional: string | null;
  id_ruta_turistica: string | number;
  nombre_recorrido: string;
  id_municipio: string | number;
  nombre_municipio: string;
  nombre_estado: string;
  id_guia: string | number;
  guia_rtn: string;
  guia_acreditacion: string;
  id_comercio: string | number;
  comercio_razon_social: string;
  total_hitos: string | number;
  total_credenciales: string | number;
}

interface FilaHitoResumenExp {
  id_experiencia_turistica: string | number;
  id_hito: string | number;
  nombre_hito: string;
}

interface FilaDetalleBase extends FilaExperiencia {
  estado_ruta: string;
  duracion_ruta: string | number;
  nivel_dificultad: string;
  guia_codigo_licencia: string;
  guia_tarifa_horaria: string | number;
  adscrito_en_sirve: boolean;
  comercio_rif: string;
  comercio_categoria: string;
  comercio_aforo: string | number;
  credenciales_emitidas: string | number;
  credenciales_canjeadas: string | number;
  max_beneficiarios_credencial: string | number;
}

interface FilaHitoDetalleExp {
  id_hito: string | number;
  nombre_hito: string;
  estado_operativo: string;
  nombre_parroquia: string;
  nombre_municipio: string;
  nombre_estado: string;
  pertenece_a_ruta: boolean;
  orden_en_ruta: string | number | null;
}

interface FilaTotal {
  total: string | number;
}

const ORDEN_EXPERIENCIAS_SQL: Record<SortExperiencia, string> = {
  fechaActivacion: 'et.fecha_activacion',
  fechaVencimiento: 'et.fecha_vencimiento',
  titulo: 'et.titulo',
  precioTotal: 'et.precio_total',
  porcentajeDescuento: 'et.porcentaje_descuento',
  cupoMaximoPorGrupo: 'et.cupo_maximo_por_grupo',
  totalHitos: 'total_hitos',
  id: 'et.id_experiencia_turistica',
};

const ORDEN_VIGENTES_SQL: Record<SortPromocionVigente, string> = {
  fechaVencimiento: 'et.fecha_vencimiento',
  porcentajeDescuento: 'et.porcentaje_descuento',
  precioTotal: 'et.precio_total',
  titulo: 'et.titulo',
  fechaActivacion: 'et.fecha_activacion',
};

const EXPRESION_ESTADO_VIGENCIA = `
  CASE
    WHEN et.fecha_activacion > LOCALTIMESTAMP THEN 'programada'
    WHEN et.fecha_vencimiento < LOCALTIMESTAMP THEN 'vencida'
    ELSE 'vigente'
  END
`;

/** Servicio de experiencias turísticas promocionales y consulta de promociones vigentes (`[REQ-13]`..`[REQ-15]`, `[REQ-29]`, `D-32`). */
@Injectable()
export class ExperienciasService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async obtenerCatalogos(): Promise<CatalogosExperienciasRespuesta> {
    const [rutasFilas, sirveFilas, conformaFilas, guiasFilas, trabajaFilas, comerciosFilas, hitosFilas] =
      await Promise.all([
        this.dataSource.query<
          {
            id_ruta_turistica: string | number;
            nombre_recorrido: string;
            id_municipio: string | number;
            nombre_municipio: string;
            id_estado: string | number;
            nombre_estado: string;
            duracion: string | number;
            nivel_dificultad: string;
          }[]
        >(
          `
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
          `,
        ),
        this.dataSource.query<{ id_ruta_turistica: string | number; id_guia: string | number }[]>(
          `
            SELECT s.id_ruta_turistica, s.id_guia
            FROM sirve s
            INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = s.id_ruta_turistica
            WHERE rt.id_visitante_creador IS NULL
              AND rt.estado_ruta = 'activa'
            ORDER BY s.id_ruta_turistica ASC, s.id_guia ASC
          `,
        ),
        this.dataSource.query<
          {
            id_ruta_turistica: string | number;
            id_hito: string | number;
            nombre_hito: string;
            orden: string | number;
            estado_operativo: string;
            nombre_parroquia: string;
          }[]
        >(
          `
            SELECT c.id_ruta_turistica,
                   h.id_hito,
                   h.nombre_hito,
                   c.orden,
                   h.estado_operativo,
                   p.nombre_parroquia
            FROM conforma c
            INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = c.id_ruta_turistica
            INNER JOIN hito h ON h.id_hito = c.id_hito
            INNER JOIN parroquia p ON p.id_parroquia = h.id_parroquia
            WHERE rt.id_visitante_creador IS NULL
              AND rt.estado_ruta = 'activa'
            ORDER BY c.id_ruta_turistica ASC, c.orden ASC
          `,
        ),
        this.dataSource.query<
          {
            id_guia: string | number;
            rtn: string;
            codigo_licencia: string;
            acreditacion: string;
          }[]
        >(
          `
            SELECT g.id_guia, g.rtn, g.codigo_licencia, g.acreditacion
            FROM guia g
            ORDER BY g.rtn ASC
          `,
        ),
        this.dataSource.query<{ id_guia: string | number; id_municipio: string | number }[]>(
          `SELECT id_guia, id_municipio FROM trabaja ORDER BY id_guia ASC, id_municipio ASC`,
        ),
        this.dataSource.query<
          {
            id_comercio: string | number;
            rif: string;
            razon_social: string;
            categoria_comercial: string;
          }[]
        >(
          `
            SELECT c.id_comercio, c.rif, c.razon_social, c.categoria_comercial
            FROM comercio c
            ORDER BY c.razon_social ASC
          `,
        ),
        this.dataSource.query<
          {
            id_hito: string | number;
            nombre_hito: string;
            nombre_parroquia: string;
            nombre_municipio: string;
            nombre_estado: string;
            estado_operativo: string;
          }[]
        >(
          `
            SELECT h.id_hito,
                   h.nombre_hito,
                   p.nombre_parroquia,
                   m.nombre_municipio,
                   e.nombre_estado,
                   h.estado_operativo
            FROM hito h
            INNER JOIN parroquia p ON p.id_parroquia = h.id_parroquia
            INNER JOIN municipio m ON m.id_municipio = p.id_municipio
            INNER JOIN estado e ON e.id_estado = m.id_estado
            ORDER BY h.nombre_hito ASC
          `,
        ),
      ]);

    const guiasPorRuta = new Map<number, number[]>();
    const rutasPorGuia = new Map<number, number[]>();
    for (const fila of sirveFilas) {
      const idRuta = Number(fila.id_ruta_turistica);
      const idGuia = Number(fila.id_guia);
      const listaRuta = guiasPorRuta.get(idRuta) ?? [];
      listaRuta.push(idGuia);
      guiasPorRuta.set(idRuta, listaRuta);

      const listaGuia = rutasPorGuia.get(idGuia) ?? [];
      listaGuia.push(idRuta);
      rutasPorGuia.set(idGuia, listaGuia);
    }

    const hitosPorRuta = new Map<
      number,
      {
        id: number;
        nombre: string;
        orden: number;
        estadoOperativo: string;
        parroquia: string;
      }[]
    >();
    for (const fila of conformaFilas) {
      const idRuta = Number(fila.id_ruta_turistica);
      const lista = hitosPorRuta.get(idRuta) ?? [];
      lista.push({
        id: Number(fila.id_hito),
        nombre: fila.nombre_hito,
        orden: Number(fila.orden),
        estadoOperativo: fila.estado_operativo,
        parroquia: fila.nombre_parroquia,
      });
      hitosPorRuta.set(idRuta, lista);
    }

    const municipiosPorGuia = new Map<number, number[]>();
    for (const fila of trabajaFilas) {
      const idGuia = Number(fila.id_guia);
      const lista = municipiosPorGuia.get(idGuia) ?? [];
      lista.push(Number(fila.id_municipio));
      municipiosPorGuia.set(idGuia, lista);
    }

    return {
      rutas: rutasFilas.map((r) => ({
        id: Number(r.id_ruta_turistica),
        nombreRecorrido: r.nombre_recorrido,
        idMunicipio: Number(r.id_municipio),
        nombreMunicipio: r.nombre_municipio,
        idEstado: Number(r.id_estado),
        nombreEstado: r.nombre_estado,
        duracion: Number(r.duracion),
        nivelDificultad: r.nivel_dificultad,
        guiasIds: guiasPorRuta.get(Number(r.id_ruta_turistica)) ?? [],
        hitos: hitosPorRuta.get(Number(r.id_ruta_turistica)) ?? [],
      })),
      guias: guiasFilas.map((g) => ({
        id: Number(g.id_guia),
        rtn: g.rtn,
        codigoLicencia: g.codigo_licencia,
        acreditacion: g.acreditacion,
        municipiosIds: municipiosPorGuia.get(Number(g.id_guia)) ?? [],
        rutasIds: rutasPorGuia.get(Number(g.id_guia)) ?? [],
      })),
      comercios: comerciosFilas.map((c) => ({
        id: Number(c.id_comercio),
        rif: c.rif,
        razonSocial: c.razon_social,
        categoriaComercial: c.categoria_comercial,
      })),
      hitos: hitosFilas.map((h) => ({
        id: Number(h.id_hito),
        nombre: h.nombre_hito,
        parroquia: h.nombre_parroquia,
        municipio: h.nombre_municipio,
        estado: h.nombre_estado,
        estadoOperativo: h.estado_operativo,
      })),
    };
  }

  async listarExperiencias(
    consulta: ConsultarExperienciasDto,
    usuario: UsuarioSesion,
  ): Promise<ResultadoPaginado<ExperienciaResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortExperiencia = consulta.sortBy ?? 'fechaActivacion';
    const order = consulta.order ?? 'DESC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.vigencia === 'vigente') {
      condiciones.push(`et.fecha_activacion <= LOCALTIMESTAMP AND et.fecha_vencimiento >= LOCALTIMESTAMP`);
    } else if (consulta.vigencia === 'programada') {
      condiciones.push(`et.fecha_activacion > LOCALTIMESTAMP`);
    } else if (consulta.vigencia === 'vencida') {
      condiciones.push(`et.fecha_vencimiento < LOCALTIMESTAMP`);
    }

    this.aplicarFiltrosComunes(condiciones, params, consulta, usuario);

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';
    const columnaOrden = ORDEN_EXPERIENCIAS_SQL[sortBy];

    return this.ejecutarConsultaPaginada(whereSql, params, columnaOrden, order, sortBy, page, limit, offset);
  }

  async listarPromocionesVigentes(
    consulta: ConsultarPromocionesVigentesDto,
    usuario: UsuarioSesion,
  ): Promise<ResultadoPaginado<ExperienciaResumen>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortPromocionVigente = consulta.sortBy ?? 'fechaVencimiento';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.fechaReferencia) {
      const esSoloFecha = /^\d{4}-\d{2}-\d{2}$/.test(consulta.fechaReferencia);
      const fechaNormalizada = this.normalizarFecha(consulta.fechaReferencia, 'inicio');
      params.push(fechaNormalizada);
      const idx = params.length;
      if (esSoloFecha) {
        condiciones.push(
          `CAST(et.fecha_activacion AS DATE) <= CAST($${idx} AS DATE) AND CAST(et.fecha_vencimiento AS DATE) >= CAST($${idx} AS DATE)`,
        );
      } else {
        condiciones.push(`et.fecha_activacion <= $${idx}::timestamp AND et.fecha_vencimiento >= $${idx}::timestamp`);
      }
    } else {
      condiciones.push(`et.fecha_activacion <= LOCALTIMESTAMP AND et.fecha_vencimiento >= LOCALTIMESTAMP`);
    }

    this.aplicarFiltrosComunes(condiciones, params, consulta, usuario);

    const whereSql = `WHERE ${condiciones.join(' AND ')}`;
    const columnaOrden = ORDEN_VIGENTES_SQL[sortBy];

    return this.ejecutarConsultaPaginada(whereSql, params, columnaOrden, order, sortBy, page, limit, offset);
  }

  async obtenerDetalle(id: number): Promise<ExperienciaDetalle> {
    const filas = await this.dataSource.query<FilaDetalleBase[]>(
      `
        SELECT et.id_experiencia_turistica,
               et.titulo,
               et.descripcion,
               et.fecha_activacion,
               et.fecha_vencimiento,
               ${EXPRESION_ESTADO_VIGENCIA} AS estado_vigencia,
               et.precio_total,
               et.cupo_maximo_por_grupo,
               et.porcentaje_descuento,
               et.codigo_promocional,
               et.id_ruta_turistica,
               rt.nombre_recorrido,
               rt.estado_ruta,
               rt.duracion AS duracion_ruta,
               rt.nivel_dificultad,
               m.id_municipio,
               m.nombre_municipio,
               e.nombre_estado,
               et.id_guia,
               g.rtn AS guia_rtn,
               g.codigo_licencia AS guia_codigo_licencia,
               g.acreditacion AS guia_acreditacion,
               g.tarifa_horaria AS guia_tarifa_horaria,
               EXISTS (
                 SELECT 1 FROM sirve s
                 WHERE s.id_guia = et.id_guia AND s.id_ruta_turistica = et.id_ruta_turistica
               ) AS adscrito_en_sirve,
               et.id_comercio,
               c.rif AS comercio_rif,
               c.razon_social AS comercio_razon_social,
               c.categoria_comercial AS comercio_categoria,
               c.aforo AS comercio_aforo,
               (SELECT COUNT(*) FROM incluye inc WHERE inc.id_experiencia_turistica = et.id_experiencia_turistica) AS total_hitos,
               (SELECT COUNT(*) FROM credencial_digital cd WHERE cd.id_experiencia_turistica = et.id_experiencia_turistica) AS total_credenciales,
               (SELECT COUNT(*) FROM credencial_digital cd WHERE cd.id_experiencia_turistica = et.id_experiencia_turistica AND cd.estado_pase = 'emitido') AS credenciales_emitidas,
               (SELECT COUNT(*) FROM credencial_digital cd WHERE cd.id_experiencia_turistica = et.id_experiencia_turistica AND cd.estado_pase = 'canjeado') AS credenciales_canjeadas,
               (SELECT COALESCE(MAX(cd.cantidad_beneficiarios), 0) FROM credencial_digital cd WHERE cd.id_experiencia_turistica = et.id_experiencia_turistica AND cd.estado_pase IN ('emitido', 'canjeado')) AS max_beneficiarios_credencial
        FROM experiencia_turistica et
        INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = et.id_ruta_turistica
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        INNER JOIN guia g ON g.id_guia = et.id_guia
        INNER JOIN comercio c ON c.id_comercio = et.id_comercio
        WHERE et.id_experiencia_turistica = $1
        LIMIT 1
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la experiencia turística especificada.');
    }

    const row = filas[0];
    const hitosFilas = await this.dataSource.query<FilaHitoDetalleExp[]>(
      `
        SELECT h.id_hito,
               h.nombre_hito,
               h.estado_operativo,
               p.nombre_parroquia,
               m.nombre_municipio,
               e.nombre_estado,
               (cf.id_conforma IS NOT NULL) AS pertenece_a_ruta,
               cf.orden AS orden_en_ruta
        FROM incluye inc
        INNER JOIN hito h ON h.id_hito = inc.id_hito
        INNER JOIN parroquia p ON p.id_parroquia = h.id_parroquia
        INNER JOIN municipio m ON m.id_municipio = p.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN conforma cf
          ON cf.id_ruta_turistica = $2
         AND cf.id_hito = h.id_hito
        WHERE inc.id_experiencia_turistica = $1
        ORDER BY cf.orden ASC NULLS LAST, h.nombre_hito ASC
      `,
      [id, Number(row.id_ruta_turistica)],
    );

    const hitos: HitoIncluidoDetalle[] = hitosFilas.map((h) => ({
      id: Number(h.id_hito),
      nombre: h.nombre_hito,
      estadoOperativo: h.estado_operativo,
      parroquia: h.nombre_parroquia,
      municipio: h.nombre_municipio,
      estado: h.nombre_estado,
      perteneceARuta: Boolean(h.pertenece_a_ruta),
      ordenEnRuta: h.orden_en_ruta !== null ? Number(h.orden_en_ruta) : null,
    }));

    return {
      ...this.mapearResumen(
        row,
        hitos.map((h) => ({ id: h.id, nombre: h.nombre })),
      ),
      ruta: {
        id: Number(row.id_ruta_turistica),
        nombreRecorrido: row.nombre_recorrido,
        estadoRuta: row.estado_ruta,
        duracion: Number(row.duracion_ruta),
        nivelDificultad: row.nivel_dificultad,
        idMunicipio: Number(row.id_municipio),
        nombreMunicipio: row.nombre_municipio,
        nombreEstado: row.nombre_estado,
      },
      guia: {
        id: Number(row.id_guia),
        rtn: row.guia_rtn,
        codigoLicencia: row.guia_codigo_licencia,
        acreditacion: row.guia_acreditacion,
        tarifaHoraria: Number(row.guia_tarifa_horaria),
        adscritoEnSirve: Boolean(row.adscrito_en_sirve),
      },
      comercio: {
        id: Number(row.id_comercio),
        rif: row.comercio_rif,
        razonSocial: row.comercio_razon_social,
        categoriaComercial: row.comercio_categoria,
        aforo: Number(row.comercio_aforo),
      },
      hitos,
      conteos: {
        totalCredenciales: Number(row.total_credenciales),
        credencialesEmitidas: Number(row.credenciales_emitidas),
        credencialesCanjeadas: Number(row.credenciales_canjeadas),
        maxBeneficiariosCredencial: Number(row.max_beneficiarios_credencial),
      },
    };
  }

  async crearExperiencia(dto: CrearExperienciaDto, usuario: UsuarioSesion): Promise<ExperienciaDetalle> {
    const fechaActivacion = this.normalizarFecha(dto.fechaActivacion, 'inicio');
    const fechaVencimiento = this.normalizarFecha(dto.fechaVencimiento, 'fin');
    this.validarRangoFechas(fechaActivacion, fechaVencimiento);

    const { idGuia, idComercio } = this.resolverActoresCreacion(dto, usuario);
    const hitosIds = Array.from(new Set(dto.hitosIds));
    if (hitosIds.length === 0) {
      throw new BadRequestException('RR-28: Toda experiencia debe incluir al menos un hito.');
    }

    const codigoPromocional = dto.codigoPromocional ? dto.codigoPromocional.trim().toUpperCase() : null;
    const descripcion = dto.descripcion ? dto.descripcion.trim() : null;

    const idCreado = await this.dataSource.transaction(async (manager) => {
      await this.validarCoherenciaExperiencia(manager, {
        idRutaTuristica: dto.idRutaTuristica,
        exigirRutaActiva: true,
        idGuia,
        idComercio,
        hitosIds,
        validarHitosNoCerrados: true,
      });

      const duplicada = await manager.query<{ id_experiencia_turistica: string | number }[]>(
        `
          SELECT id_experiencia_turistica
          FROM experiencia_turistica
          WHERE titulo = $1
            AND fecha_activacion = $2::timestamp
          LIMIT 1
        `,
        [dto.titulo, fechaActivacion],
      );
      if (duplicada.length > 0) {
        throw new ConflictException(
          'Ya existe una experiencia turística con el mismo título y fecha de activación.',
        );
      }

      const insertExp = await manager.query<{ id_experiencia_turistica: string | number }[]>(
        `
          INSERT INTO experiencia_turistica (
            titulo,
            fecha_activacion,
            descripcion,
            precio_total,
            cupo_maximo_por_grupo,
            porcentaje_descuento,
            fecha_vencimiento,
            codigo_promocional,
            id_ruta_turistica,
            id_guia,
            id_comercio
          )
          VALUES ($1, $2::timestamp, $3, $4, $5, $6, $7::timestamp, $8, $9, $10, $11)
          RETURNING id_experiencia_turistica
        `,
        [
          dto.titulo,
          fechaActivacion,
          descripcion,
          dto.precioTotal,
          dto.cupoMaximoPorGrupo,
          dto.porcentajeDescuento,
          fechaVencimiento,
          codigoPromocional,
          dto.idRutaTuristica,
          idGuia,
          idComercio,
        ],
      );
      const idExperiencia = Number(insertExp[0].id_experiencia_turistica);

      for (const idHito of hitosIds) {
        await manager.query(
          `INSERT INTO incluye (id_experiencia_turistica, id_hito) VALUES ($1, $2)`,
          [idExperiencia, idHito],
        );
      }

      return idExperiencia;
    });

    return this.obtenerDetalle(idCreado);
  }

  async actualizarExperiencia(
    id: number,
    dto: ActualizarExperienciaDto,
    usuario: UsuarioSesion,
  ): Promise<ExperienciaDetalle> {
    const actual = await this.obtenerDetalle(id);
    this.validarTitularidad(actual, usuario);

    if (usuario.rol === Rol.COMERCIO && dto.idComercio !== undefined && dto.idComercio !== actual.idComercio) {
      throw new ForbiddenException('Un comercio aliado no puede transferir la titularidad de la experiencia a otro comercio.');
    }
    if (usuario.rol === Rol.GUIA && dto.idGuia !== undefined && dto.idGuia !== actual.idGuia) {
      throw new ForbiddenException('Un guía turístico no puede reasignar la experiencia a otro guía.');
    }

    const tituloFinal = dto.titulo ?? actual.titulo;
    const fechaActivacionFinal =
      dto.fechaActivacion !== undefined
        ? this.normalizarFecha(dto.fechaActivacion, 'inicio')
        : actual.fechaActivacion;
    const fechaVencimientoFinal =
      dto.fechaVencimiento !== undefined
        ? this.normalizarFecha(dto.fechaVencimiento, 'fin')
        : actual.fechaVencimiento;
    this.validarRangoFechas(fechaActivacionFinal, fechaVencimientoFinal);

    const descripcionFinal = dto.descripcion !== undefined ? dto.descripcion : actual.descripcion;
    const precioTotalFinal = dto.precioTotal ?? actual.precioTotal;
    const cupoFinal = dto.cupoMaximoPorGrupo ?? actual.cupoMaximoPorGrupo;
    const descuentoFinal = dto.porcentajeDescuento ?? actual.porcentajeDescuento;
    const codigoFinal =
      dto.codigoPromocional !== undefined
        ? dto.codigoPromocional
          ? dto.codigoPromocional.trim().toUpperCase()
          : null
        : actual.codigoPromocional;
    const idRutaFinal = dto.idRutaTuristica ?? actual.idRutaTuristica;
    const idGuiaFinal = dto.idGuia ?? actual.idGuia;
    const idComercioFinal = dto.idComercio ?? actual.idComercio;
    const hitosIdsFinales =
      dto.hitosIds !== undefined ? Array.from(new Set(dto.hitosIds)) : actual.hitos.map((h) => h.id);

    if (hitosIdsFinales.length === 0) {
      throw new BadRequestException('RR-28: Toda experiencia debe incluir al menos un hito.');
    }

    const cambioRuta = idRutaFinal !== actual.idRutaTuristica;
    const reemplazoHitos = dto.hitosIds !== undefined;

    await this.dataSource.transaction(async (manager) => {
      await this.validarCoherenciaExperiencia(manager, {
        idRutaTuristica: idRutaFinal,
        exigirRutaActiva: cambioRuta,
        idGuia: idGuiaFinal,
        idComercio: idComercioFinal,
        hitosIds: hitosIdsFinales,
        validarHitosNoCerrados: cambioRuta || reemplazoHitos,
      });

      const depFilas = await manager.query<
        {
          total_activas: string | number;
          max_beneficiarios: string | number;
          min_fecha: Date | string | null;
          max_fecha: Date | string | null;
        }[]
      >(
        `
          SELECT COUNT(*) AS total_activas,
                 COALESCE(MAX(cantidad_beneficiarios), 0) AS max_beneficiarios,
                 MIN(fecha_credencial) AS min_fecha,
                 MAX(fecha_credencial) AS max_fecha
          FROM credencial_digital
          WHERE id_experiencia_turistica = $1
            AND estado_pase IN ('emitido', 'canjeado')
        `,
        [id],
      );

      const dep = depFilas[0];
      const totalActivas = Number(dep?.total_activas ?? 0);
      if (totalActivas > 0) {
        const maxBeneficiarios = Number(dep.max_beneficiarios ?? 0);
        if (cupoFinal < maxBeneficiarios) {
          throw new ConflictException(
            `[RR-37] No se puede reducir el cupo máximo por debajo de ${maxBeneficiarios} porque ya existen credenciales emitidas o canjeadas.`,
          );
        }

        const inicioDia = fechaActivacionFinal.slice(0, 10);
        const finDia = fechaVencimientoFinal.slice(0, 10);
        const minCredDia = dep.min_fecha ? new Date(dep.min_fecha).toISOString().slice(0, 10) : null;
        const maxCredDia = dep.max_fecha ? new Date(dep.max_fecha).toISOString().slice(0, 10) : null;

        if ((minCredDia && inicioDia > minCredDia) || (maxCredDia && finDia < maxCredDia)) {
          throw new ConflictException(
            '[RR-37] El nuevo rango de fechas dejaría fuera credenciales emitidas o canjeadas existentes.',
          );
        }

        if (idGuiaFinal !== actual.idGuia || idComercioFinal !== actual.idComercio) {
          throw new ConflictException(
            '[RR-35] No se puede cambiar el guía ni el comercio responsable mientras existan credenciales emitidas o canjeadas asociadas.',
          );
        }
      }

      const duplicada = await manager.query<{ id_experiencia_turistica: string | number }[]>(
        `
          SELECT id_experiencia_turistica
          FROM experiencia_turistica
          WHERE titulo = $1
            AND fecha_activacion = $2::timestamp
            AND id_experiencia_turistica <> $3
          LIMIT 1
        `,
        [tituloFinal, fechaActivacionFinal, id],
      );
      if (duplicada.length > 0) {
        throw new ConflictException(
          'Ya existe otra experiencia turística con el mismo título y fecha de activación.',
        );
      }

      await manager.query(
        `
          UPDATE experiencia_turistica
             SET titulo = $1,
                 fecha_activacion = $2::timestamp,
                 descripcion = $3,
                 precio_total = $4,
                 cupo_maximo_por_grupo = $5,
                 porcentaje_descuento = $6,
                 fecha_vencimiento = $7::timestamp,
                 codigo_promocional = $8,
                 id_ruta_turistica = $9,
                 id_guia = $10,
                 id_comercio = $11
           WHERE id_experiencia_turistica = $12
        `,
        [
          tituloFinal,
          fechaActivacionFinal,
          descripcionFinal,
          precioTotalFinal,
          cupoFinal,
          descuentoFinal,
          fechaVencimientoFinal,
          codigoFinal,
          idRutaFinal,
          idGuiaFinal,
          idComercioFinal,
          id,
        ],
      );

      if (reemplazoHitos) {
        await manager.query(`DELETE FROM incluye WHERE id_experiencia_turistica = $1`, [id]);
        for (const idHito of hitosIdsFinales) {
          await manager.query(
            `INSERT INTO incluye (id_experiencia_turistica, id_hito) VALUES ($1, $2)`,
            [id, idHito],
          );
        }
      }
    });

    return this.obtenerDetalle(id);
  }

  async finalizarExperiencia(id: number, usuario: UsuarioSesion): Promise<ExperienciaDetalle> {
    const actual = await this.obtenerDetalle(id);
    this.validarTitularidad(actual, usuario);

    if (actual.estadoVigencia === 'vencida') {
      throw new ConflictException('La experiencia turística ya se encuentra vencida.');
    }

    if (actual.estadoVigencia === 'programada') {
      throw new ConflictException(
        'No se puede finalizar una experiencia programada que aún no inicia su vigencia; edita sus fechas o elimínala si no tiene credenciales.',
      );
    }

    const futuras = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM credencial_digital
        WHERE id_experiencia_turistica = $1
          AND estado_pase = 'emitido'
          AND CAST(fecha_credencial AS DATE) > CURRENT_DATE
      `,
      [id],
    );
    const totalFuturas = Number(futuras[0]?.total ?? 0);
    if (totalFuturas > 0) {
      throw new ConflictException(
        `[RR-37] No se puede finalizar anticipadamente porque existen ${totalFuturas} credencial(es) emitida(s) para fechas futuras.`,
      );
    }

    await this.dataSource.query(
      `
        UPDATE experiencia_turistica
           SET fecha_vencimiento = LOCALTIMESTAMP
         WHERE id_experiencia_turistica = $1
      `,
      [id],
    );

    return this.obtenerDetalle(id);
  }

  async eliminarExperiencia(
    id: number,
    usuario: UsuarioSesion,
  ): Promise<MensajeEliminacionExperiencia> {
    const actual = await this.obtenerDetalle(id);
    this.validarTitularidad(actual, usuario);

    const credenciales = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM credencial_digital
        WHERE id_experiencia_turistica = $1
      `,
      [id],
    );
    const totalCredenciales = Number(credenciales[0]?.total ?? 0);
    if (totalCredenciales > 0) {
      throw new ConflictException(
        `No se puede eliminar la experiencia "${actual.titulo}" porque tiene ${totalCredenciales} credencial(es) digital(es) asociada(s). Usa Finalizar vigencia en su lugar.`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.query(`DELETE FROM incluye WHERE id_experiencia_turistica = $1`, [id]);
      await manager.query(`DELETE FROM experiencia_turistica WHERE id_experiencia_turistica = $1`, [id]);
    });

    return {
      mensaje: 'Experiencia turística eliminada correctamente.',
      id,
    };
  }

  // =========================================================================
  // UTILIDADES PRIVADAS
  // =========================================================================

  private aplicarFiltrosComunes(
    condiciones: string[],
    params: unknown[],
    consulta: ConsultarExperienciasDto | ConsultarPromocionesVigentesDto,
    usuario: UsuarioSesion,
  ): void {
    if (consulta.idRuta !== undefined) {
      params.push(consulta.idRuta);
      condiciones.push(`et.id_ruta_turistica = $${params.length}`);
    }

    if (consulta.idHito !== undefined) {
      params.push(consulta.idHito);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM incluye inc_f
          WHERE inc_f.id_experiencia_turistica = et.id_experiencia_turistica
            AND inc_f.id_hito = $${params.length}
        )
      `);
    }

    if (consulta.codigoPromocional) {
      params.push(consulta.codigoPromocional.trim().toUpperCase());
      condiciones.push(`UPPER(COALESCE(et.codigo_promocional, '')) = $${params.length}`);
    }

    if (consulta.competencia === 'mia') {
      if (usuario.rol !== Rol.ENTE_PUBLICO) {
        throw new BadRequestException('El filtro competencia=mia solo aplica al rol ente_publico.');
      }
      params.push(usuario.id);
      const idxEnte = params.length;
      condiciones.push(`
        (EXISTS (
           SELECT 1
           FROM competencia c_mia
           WHERE c_mia.id_ente_publico = $${idxEnte}
             AND c_mia.id_municipio = m.id_municipio
         )
         OR EXISTS (
           SELECT 1
           FROM incluye inc_mia
           INNER JOIN hito h_mia ON h_mia.id_hito = inc_mia.id_hito
           INNER JOIN parroquia p_mia ON p_mia.id_parroquia = h_mia.id_parroquia
           INNER JOIN competencia c_hmia ON c_hmia.id_municipio = p_mia.id_municipio
           WHERE inc_mia.id_experiencia_turistica = et.id_experiencia_turistica
             AND c_hmia.id_ente_publico = $${idxEnte}
         ))
      `);
    }

    if (consulta.soloMias === 'true') {
      if (usuario.rol === Rol.COMERCIO) {
        params.push(usuario.id);
        condiciones.push(`et.id_comercio = $${params.length}`);
      } else if (usuario.rol === Rol.GUIA) {
        params.push(usuario.id);
        condiciones.push(`et.id_guia = $${params.length}`);
      }
    }

    if ('idComercio' in consulta && consulta.idComercio !== undefined) {
      params.push(consulta.idComercio);
      condiciones.push(`et.id_comercio = $${params.length}`);
    }

    if ('idGuia' in consulta && consulta.idGuia !== undefined) {
      params.push(consulta.idGuia);
      condiciones.push(`et.id_guia = $${params.length}`);
    }

    if ('idEstado' in consulta && consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`m.id_estado = $${params.length}`);
    }

    if ('idMunicipio' in consulta && consulta.idMunicipio !== undefined) {
      params.push(consulta.idMunicipio);
      condiciones.push(`m.id_municipio = $${params.length}`);
    }

    if ('conDescuento' in consulta && consulta.conDescuento === 'true') {
      condiciones.push(`et.porcentaje_descuento > 0`);
    } else if ('conDescuento' in consulta && consulta.conDescuento === 'false') {
      condiciones.push(`et.porcentaje_descuento = 0`);
    }

    if ('precioMin' in consulta && consulta.precioMin !== undefined) {
      params.push(consulta.precioMin);
      condiciones.push(`et.precio_total >= $${params.length}`);
    }

    if ('precioMax' in consulta && consulta.precioMax !== undefined) {
      params.push(consulta.precioMax);
      condiciones.push(`et.precio_total <= $${params.length}`);
    }

    if ('cupoMin' in consulta && consulta.cupoMin !== undefined) {
      params.push(consulta.cupoMin);
      condiciones.push(`et.cupo_maximo_por_grupo >= $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`
        (et.titulo ILIKE $${idx}
         OR COALESCE(et.descripcion, '') ILIKE $${idx}
         OR COALESCE(et.codigo_promocional, '') ILIKE $${idx}
         OR rt.nombre_recorrido ILIKE $${idx}
         OR c.razon_social ILIKE $${idx}
         OR g.rtn ILIKE $${idx}
         OR g.acreditacion ILIKE $${idx}
         OR EXISTS (
           SELECT 1
           FROM incluye inc_q
           INNER JOIN hito h_q ON h_q.id_hito = inc_q.id_hito
           WHERE inc_q.id_experiencia_turistica = et.id_experiencia_turistica
             AND h_q.nombre_hito ILIKE $${idx}
         ))
      `);
    }
  }

  private async ejecutarConsultaPaginada(
    whereSql: string,
    params: unknown[],
    columnaOrden: string,
    order: 'ASC' | 'DESC',
    sortBy: string,
    page: number,
    limit: number,
    offset: number,
  ): Promise<ResultadoPaginado<ExperienciaResumen>> {
    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM experiencia_turistica et
        INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = et.id_ruta_turistica
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        INNER JOIN guia g ON g.id_guia = et.id_guia
        INNER JOIN comercio c ON c.id_comercio = et.id_comercio
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const idxLimit = params.length + 1;
    const idxOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaExperiencia[]>(
      `
        SELECT et.id_experiencia_turistica,
               et.titulo,
               et.descripcion,
               et.fecha_activacion,
               et.fecha_vencimiento,
               ${EXPRESION_ESTADO_VIGENCIA} AS estado_vigencia,
               et.precio_total,
               et.cupo_maximo_por_grupo,
               et.porcentaje_descuento,
               et.codigo_promocional,
               et.id_ruta_turistica,
               rt.nombre_recorrido,
               m.id_municipio,
               m.nombre_municipio,
               e.nombre_estado,
               et.id_guia,
               g.rtn AS guia_rtn,
               g.acreditacion AS guia_acreditacion,
               et.id_comercio,
               c.razon_social AS comercio_razon_social,
               (SELECT COUNT(*) FROM incluye inc WHERE inc.id_experiencia_turistica = et.id_experiencia_turistica) AS total_hitos,
               (SELECT COUNT(*) FROM credencial_digital cd WHERE cd.id_experiencia_turistica = et.id_experiencia_turistica) AS total_credenciales
        FROM experiencia_turistica et
        INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = et.id_ruta_turistica
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        INNER JOIN guia g ON g.id_guia = et.id_guia
        INNER JOIN comercio c ON c.id_comercio = et.id_comercio
        ${whereSql}
        ORDER BY ${columnaOrden} ${order}, et.id_experiencia_turistica DESC
        LIMIT $${idxLimit} OFFSET $${idxOffset}
      `,
      [...params, limit, offset],
    );

    const ids = filas.map((f) => Number(f.id_experiencia_turistica));
    const hitosPorExp = new Map<number, { id: number; nombre: string }[]>();

    if (ids.length > 0) {
      const hitosFilas = await this.dataSource.query<FilaHitoResumenExp[]>(
        `
          SELECT inc.id_experiencia_turistica, h.id_hito, h.nombre_hito
          FROM incluye inc
          INNER JOIN hito h ON h.id_hito = inc.id_hito
          WHERE inc.id_experiencia_turistica = ANY($1)
          ORDER BY h.nombre_hito ASC
        `,
        [ids],
      );
      for (const h of hitosFilas) {
        const idExp = Number(h.id_experiencia_turistica);
        const lista = hitosPorExp.get(idExp) ?? [];
        lista.push({ id: Number(h.id_hito), nombre: h.nombre_hito });
        hitosPorExp.set(idExp, lista);
      }
    }

    const data = filas.map((f) =>
      this.mapearResumen(f, hitosPorExp.get(Number(f.id_experiencia_turistica)) ?? []),
    );

    return paginar(data, total, { page, limit, sortBy, order });
  }

  private resolverActoresCreacion(
    dto: CrearExperienciaDto,
    usuario: UsuarioSesion,
  ): { idGuia: number; idComercio: number } {
    if (usuario.rol === Rol.COMERCIO) {
      if (dto.idComercio !== undefined && dto.idComercio !== usuario.id) {
        throw new ForbiddenException(
          'Un comercio aliado solo puede crear experiencias promocionales a su propio nombre.',
        );
      }
      if (!dto.idGuia) {
        throw new BadRequestException('Debes seleccionar el guía turístico encargado de dirigir la experiencia.');
      }
      return { idGuia: dto.idGuia, idComercio: usuario.id };
    }

    if (usuario.rol === Rol.GUIA) {
      if (dto.idGuia !== undefined && dto.idGuia !== usuario.id) {
        throw new ForbiddenException(
          'Un guía turístico solo puede crear experiencias promocionales bajo su propia conducción.',
        );
      }
      if (!dto.idComercio) {
        throw new BadRequestException('Debes seleccionar el comercio aliado que promueve la experiencia.');
      }
      return { idGuia: usuario.id, idComercio: dto.idComercio };
    }

    if (!dto.idGuia || !dto.idComercio) {
      throw new BadRequestException(
        'Debes seleccionar tanto el guía turístico encargado como el comercio aliado promotor.',
      );
    }

    return { idGuia: dto.idGuia, idComercio: dto.idComercio };
  }

  private validarTitularidad(actual: ExperienciaDetalle, usuario: UsuarioSesion): void {
    if (usuario.rol === Rol.ADMINISTRADOR) {
      return;
    }
    if (usuario.rol === Rol.COMERCIO && actual.idComercio === usuario.id) {
      return;
    }
    if (usuario.rol === Rol.GUIA && actual.idGuia === usuario.id) {
      return;
    }

    throw new ForbiddenException(
      'Solo el administrador, el comercio promotor o el guía encargado pueden modificar o eliminar esta experiencia.',
    );
  }

  private async validarCoherenciaExperiencia(
    manager: EntityManager,
    params: {
      idRutaTuristica: number;
      exigirRutaActiva: boolean;
      idGuia: number;
      idComercio: number;
      hitosIds: number[];
      validarHitosNoCerrados: boolean;
    },
  ): Promise<void> {
    const rutas = await manager.query<
      {
        id_ruta_turistica: string | number;
        estado_ruta: string;
        id_visitante_creador: string | number | null;
      }[]
    >(
      `
        SELECT id_ruta_turistica, estado_ruta, id_visitante_creador
        FROM ruta_turistica
        WHERE id_ruta_turistica = $1
        LIMIT 1
      `,
      [params.idRutaTuristica],
    );
    if (rutas.length === 0) {
      throw new NotFoundException('No se encontró la ruta turística seleccionada.');
    }

    const ruta = rutas[0];
    if (ruta.id_visitante_creador !== null) {
      throw new BadRequestException(
        '[D-32] Las experiencias promocionales solo pueden vincularse a rutas fijas oficiales.',
      );
    }
    if (params.exigirRutaActiva && ruta.estado_ruta !== 'activa') {
      throw new BadRequestException(
        '[D-32] La ruta turística seleccionada se encuentra inactiva y no admite nuevas experiencias.',
      );
    }

    const guias = await manager.query<{ id_guia: string | number }[]>(
      `SELECT id_guia FROM guia WHERE id_guia = $1 LIMIT 1`,
      [params.idGuia],
    );
    if (guias.length === 0) {
      throw new NotFoundException('No se encontró el guía turístico seleccionado.');
    }

    const comercios = await manager.query<{ id_comercio: string | number }[]>(
      `SELECT id_comercio FROM comercio WHERE id_comercio = $1 LIMIT 1`,
      [params.idComercio],
    );
    if (comercios.length === 0) {
      throw new NotFoundException('No se encontró el comercio aliado seleccionado.');
    }

    const sirve = await manager.query<{ id_sirve: string | number }[]>(
      `
        SELECT id_sirve
        FROM sirve
        WHERE id_guia = $1 AND id_ruta_turistica = $2
        LIMIT 1
      `,
      [params.idGuia, params.idRutaTuristica],
    );
    if (sirve.length === 0) {
      throw new BadRequestException(
        '[D-32] El guía seleccionado no está adscrito a esta ruta turística en sirve.',
      );
    }

    const hitosDb = await manager.query<
      { id_hito: string | number; estado_operativo: string; en_ruta: boolean }[]
    >(
      `
        SELECT h.id_hito,
               h.estado_operativo,
               (cf.id_conforma IS NOT NULL) AS en_ruta
        FROM hito h
        LEFT JOIN conforma cf
          ON cf.id_ruta_turistica = $2
         AND cf.id_hito = h.id_hito
        WHERE h.id_hito = ANY($1)
      `,
      [params.hitosIds, params.idRutaTuristica],
    );

    if (hitosDb.length !== params.hitosIds.length) {
      throw new NotFoundException('Uno o más hitos incluidos no existen en el catálogo.');
    }

    const fueraDeRuta = hitosDb.filter((h) => !h.en_ruta);
    if (fueraDeRuta.length > 0) {
      throw new BadRequestException(
        '[D-32] Todos los hitos incluidos en la experiencia deben formar parte de la ruta turística seleccionada (conforma).',
      );
    }

    if (params.validarHitosNoCerrados) {
      const cerrados = hitosDb.filter((h) => h.estado_operativo === 'cerrado permanentemente');
      if (cerrados.length > 0) {
        throw new BadRequestException(
          '[D-32] No se pueden incluir hitos cuyo estado operativo es cerrado permanentemente.',
        );
      }
    }
  }

  private normalizarFecha(valor: string, extremo: 'inicio' | 'fin'): string {
    const limpio = valor.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
      return `${limpio} ${extremo === 'inicio' ? '00:00:00' : '23:59:00'}`;
    }

    const fecha = new Date(limpio);
    if (Number.isNaN(fecha.getTime())) {
      throw new BadRequestException(`La fecha "${valor}" no tiene un formato válido.`);
    }

    return fecha.toISOString();
  }

  private validarRangoFechas(fechaActivacion: string, fechaVencimiento: string): void {
    const tInicio = Date.parse(fechaActivacion.replace(' ', 'T'));
    const tFin = Date.parse(fechaVencimiento.replace(' ', 'T'));

    if (Number.isNaN(tInicio) || Number.isNaN(tFin) || tFin <= tInicio) {
      throw new BadRequestException(
        'RR-29: La fecha de vencimiento debe ser posterior a la fecha de activación.',
      );
    }
  }

  private mapearResumen(
    f: FilaExperiencia,
    hitosResumen: { id: number; nombre: string }[],
  ): ExperienciaResumen {
    return {
      id: Number(f.id_experiencia_turistica),
      titulo: f.titulo,
      descripcion: f.descripcion ?? null,
      fechaActivacion: new Date(f.fecha_activacion).toISOString(),
      fechaVencimiento: new Date(f.fecha_vencimiento).toISOString(),
      estadoVigencia: f.estado_vigencia,
      precioTotal: Number(f.precio_total),
      cupoMaximoPorGrupo: Number(f.cupo_maximo_por_grupo),
      porcentajeDescuento: Number(f.porcentaje_descuento),
      codigoPromocional: f.codigo_promocional ?? null,
      idRutaTuristica: Number(f.id_ruta_turistica),
      nombreRecorrido: f.nombre_recorrido,
      idMunicipio: Number(f.id_municipio),
      nombreMunicipio: f.nombre_municipio,
      nombreEstado: f.nombre_estado,
      idGuia: Number(f.id_guia),
      guiaRtn: f.guia_rtn,
      guiaAcreditacion: f.guia_acreditacion,
      idComercio: Number(f.id_comercio),
      comercioRazonSocial: f.comercio_razon_social,
      totalHitos: Number(f.total_hitos),
      totalCredenciales: Number(f.total_credenciales),
      hitosResumen,
    };
  }
}
