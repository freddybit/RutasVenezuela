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
import { esCodigoPg, obtenerConstraintPg } from '../../../common/utils/postgres-error.util.js';
import type { EstadoCuentaVisitante } from '../../visitantes/models/visitante.model.js';
import type {
  ActualizarInsigniaDto,
  ActualizarRangoDto,
  CompletarRecorridoDto,
  ConsultarHitosSellablesDto,
  ConsultarInsigniasDto,
  ConsultarRangosDto,
  ConsultarRecorridosDto,
  ConsultarSellosDto,
  CrearInsigniaDto,
  CrearRangoDto,
  CrearSelloDto,
  SortInsignia,
  SortRango,
  SortRecorrido,
  SortSello,
} from '../dto/pasaporte.dto.js';
import type {
  CompletarRecorridoRespuesta,
  CrearSelloRespuesta,
  HitoSellableItem,
  HitoSugeridoFaltante,
  InsigniaCatalogoItem,
  InsigniaConProgreso,
  InsigniaMasCercana,
  InvalidarSelloRespuesta,
  MensajeEliminacionCatalogo,
  PasaporteCompleto,
  RangoExploradorCatalogoItem,
  RangoExploradorItem,
  RecorridoHitoFaltante,
  RecorridoResumenItem,
  RutaCatalogoLigera,
  SelloBitacoraItem,
  SiguienteRangoInfo,
  TipoReglaInsignia,
} from '../models/pasaporte.model.js';

interface FilaPasaporteBase {
  id_visitante: string | number;
  cedula_pasaporte: string;
  nombres: string;
  apellidos: string;
  estado_cuenta: EstadoCuentaVisitante;
  especificaciones_accesibilidad: string | null;
  id_pasaporte_turistico: string | number | null;
  codigo_pasaporte: string | null;
  fecha_apertura: Date | string | null;
  estado_pasaporte: EstadoCuentaVisitante | null;
  id_rango_explorador: string | number | null;
  nombre_rango: string | null;
  sellos_minimos: string | number | null;
}

interface FilaRango {
  id_rango_explorador: string | number;
  nombre_rango: string;
  sellos_minimos: string | number;
  total_pasaportes?: string | number;
}

interface FilaInsigniaProgreso {
  id_insignia_turistica: string | number;
  titulo_insignia: string;
  descripcion: string;
  icono: string;
  tipo_regla: TipoReglaInsignia;
  categoria_requerida: string | null;
  cantidad_sellos: string | number | null;
  id_ruta_turistica: string | number | null;
  nombre_recorrido: string | null;
  fecha_obtencion: Date | string | null;
  total_obtenidas?: string | number;
}

interface FilaSello {
  id_paso: string | number;
  id_visitante: string | number;
  nombre_visitante: string;
  id_hito: string | number;
  nombre_hito: string;
  categorias: string[] | null;
  nombre_parroquia: string;
  nombre_municipio: string;
  nombre_estado: string;
  latitud: string | number;
  longitud: string | number;
  elevacion_sobre_nivel_mar: string | number;
  altura_dentro_estructura: string | number;
  fecha_paso: Date | string;
  hora_paso: string;
  validado: boolean;
}

interface FilaTotal {
  total: string | number;
}

const ORDEN_SELLOS_SQL: Record<SortSello, string> = {
  fechaPaso: 'p.fecha_paso',
  hito: 'h.nombre_hito',
  estado: 'e.nombre_estado',
  validado: 'p.validado',
  id: 'p.id_paso',
};

const ORDEN_RANGOS_SQL: Record<SortRango, string> = {
  sellosMinimos: 'r.sellos_minimos',
  nombreRango: 'r.nombre_rango',
  totalPasaportes: 'COUNT(pt.id_pasaporte_turistico)',
  id: 'r.id_rango_explorador',
};

const ORDEN_INSIGNIAS_SQL: Record<SortInsignia, string> = {
  titulo: 'i.titulo_insignia',
  tipoRegla: 'i.tipo_regla',
  cantidadSellos: 'COALESCE(i.cantidad_sellos, 0)',
  totalObtenidas: 'COUNT(l.id_logro)',
  id: 'i.id_insignia_turistica',
};

const ORDEN_RECORRIDOS_SQL: Record<SortRecorrido, string> = {
  ruta: 'rt.nombre_recorrido',
  completado: 'COALESCE(rec.completado, FALSE)',
  fechaCompletado: 'rec.fecha_completado',
  avance:
    '(CASE WHEN COUNT(DISTINCT c.id_hito) = 0 THEN 0 ELSE ROUND((COUNT(DISTINCT p.id_hito)::numeric / COUNT(DISTINCT c.id_hito)) * 100) END)',
  id: 'rt.id_ruta_turistica',
};

/**
 * Servicio del Pasaporte Turístico Digital (`[VA-01]`), bitácora de sellos (`[REQ-20]` lectura)
 * y administración de catálogos de gamificación (`[REQ-31]`).
 */
@Injectable()
export class PasaporteService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async obtenerPasaporteVisitante(
    idVisitante: number,
    usuario: UsuarioSesion,
  ): Promise<PasaporteCompleto> {
    if (usuario.rol === Rol.VISITANTE && usuario.id !== idVisitante) {
      throw new ForbiddenException('Solo puedes consultar tu propio pasaporte turístico.');
    }

    const baseFilas = await this.dataSource.query<FilaPasaporteBase[]>(
      `
        SELECT v.id_visitante,
               v.cedula_pasaporte,
               v.nombres,
               v.apellidos,
               v.estado_cuenta,
               v.especificaciones_accesibilidad,
               pt.id_pasaporte_turistico,
               pt.codigo_pasaporte,
               pt.fecha_apertura,
               pt.estado_pasaporte,
               re.id_rango_explorador,
               re.nombre_rango,
               re.sellos_minimos
        FROM visitante v
        LEFT JOIN pasaporte_turistico pt ON pt.id_visitante = v.id_visitante
        LEFT JOIN rango_explorador re ON re.id_rango_explorador = pt.id_rango_explorador
        WHERE v.id_visitante = $1
        LIMIT 1
      `,
      [idVisitante],
    );

    if (baseFilas.length === 0 || !baseFilas[0].id_pasaporte_turistico) {
      throw new NotFoundException('No se encontró el pasaporte turístico del visitante.');
    }

    const base = baseFilas[0];
    const idPasaporte = Number(base.id_pasaporte_turistico);

    const kpisFilas = await this.dataSource.query<
      {
        sellos_validos: string | number;
        rutas_completadas: string | number;
        estados_visitados: string | number;
      }[]
    >(
      `
        SELECT
          (SELECT COUNT(*) FROM paso WHERE id_visitante = $1 AND validado = TRUE) AS sellos_validos,
          (SELECT COUNT(*) FROM recorrido WHERE id_visitante = $1 AND completado = TRUE) AS rutas_completadas,
          (
            SELECT COUNT(DISTINCT m.id_estado)
            FROM paso p
            INNER JOIN hito h ON h.id_hito = p.id_hito
            INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
            INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
            WHERE p.id_visitante = $1 AND p.validado = TRUE
          ) AS estados_visitados
      `,
      [idVisitante],
    );

    const sellosValidos = Number(kpisFilas[0]?.sellos_validos ?? 0);
    const rutasCompletadas = Number(kpisFilas[0]?.rutas_completadas ?? 0);
    const estadosVisitados = Number(kpisFilas[0]?.estados_visitados ?? 0);

    const rangosFilas = await this.dataSource.query<FilaRango[]>(
      `
        SELECT id_rango_explorador, nombre_rango, sellos_minimos
        FROM rango_explorador
        ORDER BY sellos_minimos ASC, id_rango_explorador ASC
      `,
    );

    const rangos: RangoExploradorItem[] = rangosFilas.map((r) => ({
      id: Number(r.id_rango_explorador),
      nombreRango: r.nombre_rango,
      sellosMinimos: Number(r.sellos_minimos),
      alcanzado: sellosValidos >= Number(r.sellos_minimos),
    }));

    const siguienteRangoRow = rangos.find((r) => r.sellosMinimos > sellosValidos) ?? null;
    const siguienteRango: SiguienteRangoInfo | null = siguienteRangoRow
      ? {
          id: siguienteRangoRow.id,
          nombreRango: siguienteRangoRow.nombreRango,
          sellosMinimos: siguienteRangoRow.sellosMinimos,
          sellosFaltantes: Math.max(0, siguienteRangoRow.sellosMinimos - sellosValidos),
        }
      : null;

    const rangoActual =
      base.id_rango_explorador !== null && base.nombre_rango !== null
        ? {
            id: Number(base.id_rango_explorador),
            nombreRango: base.nombre_rango,
            sellosMinimos: Number(base.sellos_minimos ?? 0),
          }
        : null;

    const [insigniasFilas, conteosCategoria, conteosRuta] = await Promise.all([
      this.dataSource.query<FilaInsigniaProgreso[]>(
        `
          SELECT i.id_insignia_turistica,
                 i.titulo_insignia,
                 i.descripcion,
                 i.icono,
                 i.tipo_regla,
                 i.categoria_requerida,
                 i.cantidad_sellos,
                 i.id_ruta_turistica,
                 rt.nombre_recorrido,
                 l.fecha_obtencion
          FROM insignia_turistica i
          LEFT JOIN logro l
            ON l.id_insignia_turistica = i.id_insignia_turistica
           AND l.id_pasaporte_turistico = $1
          LEFT JOIN ruta_turistica rt
            ON rt.id_ruta_turistica = i.id_ruta_turistica
          ORDER BY (l.fecha_obtencion IS NULL) ASC, i.id_insignia_turistica ASC
        `,
        [idPasaporte],
      ),
      this.dataSource.query<{ categoria: string; total: string | number }[]>(
        `
          SELECT hc.categoria, COUNT(DISTINCT p.id_hito) AS total
          FROM paso p
          INNER JOIN hito_categoria hc ON hc.id_hito = p.id_hito
          WHERE p.id_visitante = $1 AND p.validado = TRUE
          GROUP BY hc.categoria
        `,
        [idVisitante],
      ),
      this.dataSource.query<
        {
          id_ruta_turistica: string | number;
          total_hitos: string | number;
          hitos_sellados: string | number;
          ruta_completada: boolean | null;
        }[]
      >(
        `
          SELECT c.id_ruta_turistica,
                 COUNT(DISTINCT c.id_hito) AS total_hitos,
                 COUNT(DISTINCT CASE WHEN p.id_paso IS NOT NULL THEN c.id_hito END) AS hitos_sellados,
                 BOOL_OR(COALESCE(r.completado, FALSE)) AS ruta_completada
          FROM conforma c
          LEFT JOIN paso p
            ON p.id_hito = c.id_hito
           AND p.id_visitante = $1
           AND p.validado = TRUE
          LEFT JOIN recorrido r
            ON r.id_ruta_turistica = c.id_ruta_turistica
           AND r.id_visitante = $1
          GROUP BY c.id_ruta_turistica
        `,
        [idVisitante],
      ),
    ]);

    const mapaCategoria = new Map<string, number>(
      conteosCategoria.map((c) => [c.categoria.trim().toLowerCase(), Number(c.total)]),
    );
    const mapaRuta = new Map<
      number,
      { totalHitos: number; hitosSellados: number; completada: boolean }
    >(
      conteosRuta.map((r) => [
        Number(r.id_ruta_turistica),
        {
          totalHitos: Number(r.total_hitos),
          hitosSellados: Number(r.hitos_sellados),
          completada: Boolean(r.ruta_completada),
        },
      ]),
    );

    const insignias: InsigniaConProgreso[] = insigniasFilas.map((row) => {
      const obtenida = row.fecha_obtencion !== null;
      const idRuta = row.id_ruta_turistica !== null ? Number(row.id_ruta_turistica) : null;
      let progresoActual = 0;
      let progresoObjetivo = 1;

      if (row.tipo_regla === 'categoría') {
        const objetivo = Math.max(1, Number(row.cantidad_sellos ?? 1));
        const cat = (row.categoria_requerida ?? '').trim().toLowerCase();
        const actual = mapaCategoria.get(cat) ?? 0;
        progresoObjetivo = objetivo;
        progresoActual = obtenida ? objetivo : Math.min(actual, objetivo);
      } else if (idRuta !== null) {
        const infoRuta = mapaRuta.get(idRuta);
        const total = Math.max(1, infoRuta?.totalHitos ?? 1);
        progresoObjetivo = total;
        progresoActual = obtenida || infoRuta?.completada ? total : Math.min(infoRuta?.hitosSellados ?? 0, total);
      }

      const porcentajeProgreso = Math.min(
        100,
        Math.round((progresoActual / Math.max(1, progresoObjetivo)) * 100),
      );

      return {
        id: Number(row.id_insignia_turistica),
        titulo: row.titulo_insignia,
        descripcion: row.descripcion,
        icono: row.icono,
        tipoRegla: row.tipo_regla,
        categoriaRequerida: row.categoria_requerida ?? null,
        cantidadSellos: row.cantidad_sellos !== null ? Number(row.cantidad_sellos) : null,
        idRutaTuristica: idRuta,
        nombreRecorrido: row.nombre_recorrido ?? null,
        progresoActual,
        progresoObjetivo,
        porcentajeProgreso,
        obtenida,
        fechaObtencion: row.fecha_obtencion ? new Date(row.fecha_obtencion).toISOString() : null,
      };
    });

    const insigniaMasCercana = await this.construirInsigniaMasCercana(idVisitante, insignias);
    const insigniasObtenidas = insignias.filter((i) => i.obtenida).length;

    return {
      visitante: {
        id: Number(base.id_visitante),
        cedulaPasaporte: base.cedula_pasaporte,
        nombres: base.nombres,
        apellidos: base.apellidos,
        estadoCuenta: base.estado_cuenta,
        especificacionesAccesibilidad: base.especificaciones_accesibilidad ?? null,
      },
      pasaporte: {
        id: idPasaporte,
        codigoPasaporte: base.codigo_pasaporte ?? '',
        fechaApertura: base.fecha_apertura
          ? new Date(base.fecha_apertura).toISOString()
          : new Date().toISOString(),
        estadoPasaporte: base.estado_pasaporte ?? base.estado_cuenta,
      },
      rangoActual,
      siguienteRango,
      rangos,
      resumen: {
        sellosValidos,
        insigniasObtenidas,
        totalInsignias: insignias.length,
        rutasCompletadas,
        estadosVisitados,
      },
      insignias,
      insigniaMasCercana,
    };
  }

  async recalcularPasaporte(
    idVisitante: number,
    usuario: UsuarioSesion,
  ): Promise<PasaporteCompleto> {
    const existe = await this.dataSource.query<{ id_visitante: string | number }[]>(
      `SELECT id_visitante FROM visitante WHERE id_visitante = $1 LIMIT 1`,
      [idVisitante],
    );
    if (existe.length === 0) {
      throw new NotFoundException('No se encontró el visitante especificado.');
    }

    await this.dataSource.query(`SELECT fn_recalcular_pasaporte_visitante($1)`, [idVisitante]);
    return this.obtenerPasaporteVisitante(idVisitante, usuario);
  }

  async listarSellos(
    consulta: ConsultarSellosDto,
    usuario: UsuarioSesion,
  ): Promise<ResultadoPaginado<SelloBitacoraItem>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortSello = consulta.sortBy ?? 'fechaPaso';
    const order = consulta.order ?? 'DESC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    const idVisitanteFiltro =
      usuario.rol === Rol.VISITANTE ? usuario.id : consulta.idVisitante;

    if (idVisitanteFiltro !== undefined) {
      params.push(idVisitanteFiltro);
      condiciones.push(`p.id_visitante = $${params.length}`);
    }

    if (consulta.idEstado !== undefined) {
      params.push(consulta.idEstado);
      condiciones.push(`m.id_estado = $${params.length}`);
    }

    if (consulta.categoria) {
      params.push(consulta.categoria);
      condiciones.push(`
        EXISTS (
          SELECT 1 FROM hito_categoria hc_f
          WHERE hc_f.id_hito = h.id_hito AND hc_f.categoria = $${params.length}
        )
      `);
    }

    if (consulta.validado !== undefined) {
      params.push(consulta.validado === 'true');
      condiciones.push(`p.validado = $${params.length}`);
    }

    if (consulta.desde) {
      params.push(consulta.desde);
      condiciones.push(`CAST(p.fecha_paso AS DATE) >= CAST($${params.length} AS DATE)`);
    }

    if (consulta.hasta) {
      params.push(consulta.hasta);
      condiciones.push(`CAST(p.fecha_paso AS DATE) <= CAST($${params.length} AS DATE)`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`
        (h.nombre_hito ILIKE $${idx}
         OR pa.nombre_parroquia ILIKE $${idx}
         OR m.nombre_municipio ILIKE $${idx}
         OR e.nombre_estado ILIKE $${idx}
         OR (v.nombres || ' ' || v.apellidos) ILIKE $${idx})
      `);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM paso p
        INNER JOIN visitante v ON v.id_visitante = p.id_visitante
        INNER JOIN hito h ON h.id_hito = p.id_hito
        INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
        INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_SELLOS_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaSello[]>(
      `
        SELECT p.id_paso,
               p.id_visitante,
               (v.nombres || ' ' || v.apellidos) AS nombre_visitante,
               h.id_hito,
               h.nombre_hito,
               COALESCE(
                 ARRAY_AGG(DISTINCT hc.categoria) FILTER (WHERE hc.categoria IS NOT NULL),
                 ARRAY[]::VARCHAR[]
               ) AS categorias,
               pa.nombre_parroquia,
               m.nombre_municipio,
               e.nombre_estado,
               ug.latitud,
               ug.longitud,
               ug.elevacion_sobre_nivel_mar,
               ug.altura_dentro_estructura,
               p.fecha_paso,
               TO_CHAR(p.hora_paso, 'HH24:MI:SS') AS hora_paso,
               p.validado
        FROM paso p
        INNER JOIN visitante v ON v.id_visitante = p.id_visitante
        INNER JOIN hito h ON h.id_hito = p.id_hito
        INNER JOIN ubicacion_geografica ug ON ug.id_ubicacion_geografica = h.id_ubicacion_geografica
        INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
        INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN hito_categoria hc ON hc.id_hito = h.id_hito
        ${whereSql}
        GROUP BY p.id_paso, p.id_visitante, v.nombres, v.apellidos,
                 h.id_hito, h.nombre_hito, pa.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
                 ug.latitud, ug.longitud, ug.elevacion_sobre_nivel_mar, ug.altura_dentro_estructura,
                 p.fecha_paso, p.hora_paso, p.validado
        ORDER BY ${columnaOrden} ${order}, p.id_paso DESC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearFilaSello(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  // =========================================================================
  // ESTAMPADO / AUDITORÍA DE SELLOS Y CIERRE DE RECORRIDOS ([REQ-20], [RR-47])
  // =========================================================================

  async listarHitosSellables(
    consulta: ConsultarHitosSellablesDto,
    usuario: UsuarioSesion,
  ): Promise<HitoSellableItem[]> {
    const idVisitante =
      usuario.rol === Rol.VISITANTE ? usuario.id : (consulta.idVisitante ?? 0);

    const filas = await this.dataSource.query<
      {
        id_hito: string | number;
        nombre_hito: string;
        nombre_parroquia: string;
        nombre_municipio: string;
        nombre_estado: string;
        estado_operativo: string;
        categorias: string[] | null;
        ya_sellado: boolean;
      }[]
    >(
      `
        SELECT h.id_hito,
               h.nombre_hito,
               pa.nombre_parroquia,
               m.nombre_municipio,
               e.nombre_estado,
               h.estado_operativo,
               COALESCE(
                 ARRAY_AGG(DISTINCT hc.categoria) FILTER (WHERE hc.categoria IS NOT NULL),
                 ARRAY[]::VARCHAR[]
               ) AS categorias,
               EXISTS (
                 SELECT 1
                 FROM paso p
                 WHERE p.id_visitante = $1 AND p.id_hito = h.id_hito
               ) AS ya_sellado
        FROM hito h
        INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
        INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN hito_categoria hc ON hc.id_hito = h.id_hito
        WHERE h.estado_operativo <> 'cerrado permanentemente'
        GROUP BY h.id_hito, h.nombre_hito, pa.nombre_parroquia, m.nombre_municipio,
                 e.nombre_estado, h.estado_operativo
        ORDER BY ya_sellado ASC, h.nombre_hito ASC
      `,
      [idVisitante],
    );

    return filas.map((f) => ({
      id: Number(f.id_hito),
      nombre: f.nombre_hito,
      parroquia: f.nombre_parroquia,
      municipio: f.nombre_municipio,
      estado: f.nombre_estado,
      estadoOperativo: f.estado_operativo,
      categorias: Array.isArray(f.categorias) ? f.categorias : [],
      yaSellado: Boolean(f.ya_sellado),
    }));
  }

  async registrarSello(
    dto: CrearSelloDto,
    usuario: UsuarioSesion,
  ): Promise<CrearSelloRespuesta> {
    const idVisitante =
      usuario.rol === Rol.VISITANTE ? usuario.id : dto.idVisitante;

    if (!idVisitante) {
      throw new BadRequestException(
        'Debes indicar el visitante para estampar un sello desde administración.',
      );
    }

    const hitos = await this.dataSource.query<
      { id_hito: string | number; estado_operativo: string }[]
    >(
      `SELECT id_hito, estado_operativo FROM hito WHERE id_hito = $1 LIMIT 1`,
      [dto.idHito],
    );
    if (hitos.length === 0) {
      throw new NotFoundException('No se encontró el hito patrimonial especificado.');
    }
    if (hitos[0].estado_operativo === 'cerrado permanentemente') {
      throw new BadRequestException(
        'No se puede estampar un sello en un hito cerrado permanentemente.',
      );
    }

    if (usuario.rol !== Rol.VISITANTE) {
      const visitantes = await this.dataSource.query<{ id_visitante: string | number }[]>(
        `SELECT id_visitante FROM visitante WHERE id_visitante = $1 LIMIT 1`,
        [idVisitante],
      );
      if (visitantes.length === 0) {
        throw new NotFoundException('No se encontró el visitante especificado.');
      }
    }

    const horaNormalizada = dto.horaPaso
      ? dto.horaPaso.length === 5
        ? `${dto.horaPaso}:00`
        : dto.horaPaso
      : null;

    let idPaso: number;
    try {
      const insertadas = await this.dataSource.query<{ id_paso: string | number }[]>(
        `
          INSERT INTO paso (id_visitante, id_hito, fecha_paso, hora_paso, validado)
          VALUES (
            $1,
            $2,
            COALESCE($3::timestamp, CURRENT_TIMESTAMP),
            COALESCE($4::time(0), CAST(CURRENT_TIME AS TIME(0))),
            TRUE
          )
          RETURNING id_paso
        `,
        [idVisitante, dto.idHito, dto.fechaPaso ?? null, horaNormalizada],
      );
      idPaso = Number(insertadas[0].id_paso);
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException(
          'El visitante ya registró un sello presencial para este hito patrimonial.',
        );
      }
      throw error;
    }

    const [sello, pasaporteActualizado] = await Promise.all([
      this.obtenerSelloPorId(idPaso),
      this.obtenerPasaporteVisitante(idVisitante, usuario),
    ]);

    return { sello, pasaporteActualizado };
  }

  async invalidarSello(idPaso: number): Promise<InvalidarSelloRespuesta> {
    const actualizadas = await this.dataSource.query<{ id_paso: string | number }[]>(
      `
        UPDATE paso
        SET validado = FALSE
        WHERE id_paso = $1
        RETURNING id_paso
      `,
      [idPaso],
    );

    if (actualizadas.length === 0) {
      throw new NotFoundException('No se encontró el sello presencial especificado.');
    }

    return {
      id: Number(actualizadas[0].id_paso),
      validado: false,
      mensaje: 'Sello invalidado por auditoría antifraude y pasaporte recalculado.',
    };
  }

  async listarRecorridos(
    consulta: ConsultarRecorridosDto,
    usuario: UsuarioSesion,
  ): Promise<ResultadoPaginado<RecorridoResumenItem>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 10;
    const sortBy: SortRecorrido = consulta.sortBy ?? 'avance';
    const order = consulta.order ?? 'DESC';
    const offset = (page - 1) * limit;

    const idVisitante =
      usuario.rol === Rol.VISITANTE ? usuario.id : (consulta.idVisitante ?? 0);

    const params: unknown[] = [idVisitante];
    const condiciones: string[] = [`(rt.estado_ruta = 'activa' OR rec.id_recorrido IS NOT NULL)`];

    if (consulta.completado !== undefined) {
      params.push(consulta.completado === 'true');
      condiciones.push(`COALESCE(rec.completado, FALSE) = $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`
        (rt.nombre_recorrido ILIKE $${idx}
         OR m.nombre_municipio ILIKE $${idx}
         OR e.nombre_estado ILIKE $${idx})
      `);
    }

    const whereSql = `WHERE ${condiciones.join(' AND ')}`;

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM ruta_turistica rt
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN recorrido rec
          ON rec.id_ruta_turistica = rt.id_ruta_turistica
         AND rec.id_visitante = $1
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_RECORRIDOS_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<
      {
        id_ruta_turistica: string | number;
        nombre_recorrido: string;
        nombre_municipio: string;
        nombre_estado: string;
        nivel_dificultad: string;
        id_visitante_creador: string | number | null;
        hitos_totales: string | number;
        hitos_sellados: string | number;
        completado: boolean;
        fecha_completado: Date | string | null;
      }[]
    >(
      `
        SELECT rt.id_ruta_turistica,
               rt.nombre_recorrido,
               m.nombre_municipio,
               e.nombre_estado,
               rt.nivel_dificultad,
               rt.id_visitante_creador,
               COUNT(DISTINCT c.id_hito) AS hitos_totales,
               COUNT(DISTINCT p.id_hito) AS hitos_sellados,
               COALESCE(rec.completado, FALSE) AS completado,
               rec.fecha_completado
        FROM ruta_turistica rt
        INNER JOIN municipio m ON m.id_municipio = rt.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN conforma c ON c.id_ruta_turistica = rt.id_ruta_turistica
        LEFT JOIN paso p
          ON p.id_hito = c.id_hito
         AND p.id_visitante = $1
         AND p.validado = TRUE
        LEFT JOIN recorrido rec
          ON rec.id_ruta_turistica = rt.id_ruta_turistica
         AND rec.id_visitante = $1
        ${whereSql}
        GROUP BY rt.id_ruta_turistica, rt.nombre_recorrido, m.nombre_municipio, e.nombre_estado,
                 rt.nivel_dificultad, rt.id_visitante_creador, rec.completado, rec.fecha_completado
        ORDER BY ${columnaOrden} ${order}, rt.nombre_recorrido ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    const faltantesPorRuta = new Map<number, RecorridoHitoFaltante[]>();
    const rutaIds = filas.map((f) => Number(f.id_ruta_turistica));
    if (rutaIds.length > 0 && idVisitante > 0) {
      const faltantesFilas = await this.dataSource.query<
        {
          id_ruta_turistica: string | number;
          id_hito: string | number;
          nombre_hito: string;
          orden: string | number;
        }[]
      >(
        `
          SELECT c.id_ruta_turistica, c.id_hito, h.nombre_hito, c.orden
          FROM conforma c
          INNER JOIN hito h ON h.id_hito = c.id_hito
          WHERE c.id_ruta_turistica = ANY($1::numeric[])
            AND NOT EXISTS (
              SELECT 1
              FROM paso p
              WHERE p.id_visitante = $2 AND p.id_hito = c.id_hito AND p.validado = TRUE
            )
          ORDER BY c.id_ruta_turistica ASC, c.orden ASC
        `,
        [rutaIds, idVisitante],
      );

      for (const fal of faltantesFilas) {
        const idRuta = Number(fal.id_ruta_turistica);
        const lista = faltantesPorRuta.get(idRuta) ?? [];
        lista.push({
          idHito: Number(fal.id_hito),
          nombreHito: fal.nombre_hito,
          orden: Number(fal.orden),
        });
        faltantesPorRuta.set(idRuta, lista);
      }
    }

    return paginar(
      filas.map((f) => {
        const idRuta = Number(f.id_ruta_turistica);
        const hitosTotales = Number(f.hitos_totales ?? 0);
        const hitosSellados = Number(f.hitos_sellados ?? 0);
        const porcentajeAvance =
          hitosTotales > 0 ? Math.round((hitosSellados / hitosTotales) * 100) : 0;

        return {
          idRuta,
          nombreRecorrido: f.nombre_recorrido,
          municipio: f.nombre_municipio,
          estado: f.nombre_estado,
          nivelDificultad: f.nivel_dificultad,
          esFija: f.id_visitante_creador === null,
          hitosTotales,
          hitosSellados,
          porcentajeAvance,
          completado: Boolean(f.completado),
          fechaCompletado: f.fecha_completado
            ? new Date(f.fecha_completado).toISOString()
            : null,
          hitosFaltantes: faltantesPorRuta.get(idRuta) ?? [],
        };
      }),
      total,
      { page, limit, sortBy, order },
    );
  }

  async completarRecorrido(
    idRuta: number,
    dto: CompletarRecorridoDto,
    usuario: UsuarioSesion,
  ): Promise<CompletarRecorridoRespuesta> {
    if (usuario.rol !== Rol.VISITANTE) {
      throw new ForbiddenException('Solo el visitante titular puede completar recorridos.');
    }

    const rutas = await this.dataSource.query<
      { id_ruta_turistica: string | number; estado_ruta: string }[]
    >(
      `SELECT id_ruta_turistica, estado_ruta FROM ruta_turistica WHERE id_ruta_turistica = $1 LIMIT 1`,
      [idRuta],
    );
    if (rutas.length === 0) {
      throw new NotFoundException('No se encontró la ruta turística especificada.');
    }

    await this.dataSource.query(
      `
        INSERT INTO recorrido (id_visitante, id_ruta_turistica, fecha_completado, completado)
        VALUES ($1, $2, COALESCE($3::timestamp, CURRENT_TIMESTAMP), TRUE)
        ON CONFLICT (id_visitante, id_ruta_turistica)
        DO UPDATE SET
          completado = TRUE,
          fecha_completado = COALESCE($3::timestamp, CURRENT_TIMESTAMP)
      `,
      [usuario.id, idRuta, dto.fechaCompletado ?? null],
    );

    const [recorridoRes, pasaporteActualizado] = await Promise.all([
      this.listarRecorridos({ page: 1, limit: 100 } as ConsultarRecorridosDto, usuario),
      this.obtenerPasaporteVisitante(usuario.id, usuario),
    ]);

    const recorrido = recorridoRes.data.find((r) => r.idRuta === idRuta);
    if (!recorrido) {
      throw new NotFoundException('No se encontró el recorrido actualizado.');
    }

    return { recorrido, pasaporteActualizado };
  }

  private async obtenerSelloPorId(idPaso: number): Promise<SelloBitacoraItem> {
    const filas = await this.dataSource.query<FilaSello[]>(
      `
        SELECT p.id_paso,
               p.id_visitante,
               (v.nombres || ' ' || v.apellidos) AS nombre_visitante,
               h.id_hito,
               h.nombre_hito,
               COALESCE(
                 ARRAY_AGG(DISTINCT hc.categoria) FILTER (WHERE hc.categoria IS NOT NULL),
                 ARRAY[]::VARCHAR[]
               ) AS categorias,
               pa.nombre_parroquia,
               m.nombre_municipio,
               e.nombre_estado,
               ug.latitud,
               ug.longitud,
               ug.elevacion_sobre_nivel_mar,
               ug.altura_dentro_estructura,
               p.fecha_paso,
               TO_CHAR(p.hora_paso, 'HH24:MI:SS') AS hora_paso,
               p.validado
        FROM paso p
        INNER JOIN visitante v ON v.id_visitante = p.id_visitante
        INNER JOIN hito h ON h.id_hito = p.id_hito
        INNER JOIN ubicacion_geografica ug ON ug.id_ubicacion_geografica = h.id_ubicacion_geografica
        INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
        INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
        INNER JOIN estado e ON e.id_estado = m.id_estado
        LEFT JOIN hito_categoria hc ON hc.id_hito = h.id_hito
        WHERE p.id_paso = $1
        GROUP BY p.id_paso, p.id_visitante, v.nombres, v.apellidos,
                 h.id_hito, h.nombre_hito, pa.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
                 ug.latitud, ug.longitud, ug.elevacion_sobre_nivel_mar, ug.altura_dentro_estructura,
                 p.fecha_paso, p.hora_paso, p.validado
        LIMIT 1
      `,
      [idPaso],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el sello presencial especificado.');
    }
    return this.mapearFilaSello(filas[0]);
  }

  private mapearFilaSello(f: FilaSello): SelloBitacoraItem {
    return {
      id: Number(f.id_paso),
      idVisitante: Number(f.id_visitante),
      nombreVisitante: f.nombre_visitante,
      idHito: Number(f.id_hito),
      nombreHito: f.nombre_hito,
      categorias: Array.isArray(f.categorias) ? f.categorias : [],
      parroquia: f.nombre_parroquia,
      municipio: f.nombre_municipio,
      estado: f.nombre_estado,
      latitud: Number(f.latitud),
      longitud: Number(f.longitud),
      elevacionSobreNivelMar: Number(f.elevacion_sobre_nivel_mar),
      alturaDentroEstructura: Number(f.altura_dentro_estructura),
      fechaPaso: new Date(f.fecha_paso).toISOString(),
      horaPaso: String(f.hora_paso),
      validado: Boolean(f.validado),
    };
  }

  // =========================================================================
  // CATÁLOGO DE RANGOS DE EXPLORADOR ([REQ-31], [RR-61])
  // =========================================================================

  async listarRangos(
    consulta: ConsultarRangosDto,
  ): Promise<ResultadoPaginado<RangoExploradorCatalogoItem>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 20;
    const sortBy: SortRango = consulta.sortBy ?? 'sellosMinimos';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      condiciones.push(`r.nombre_rango ILIKE $${params.length}`);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';
    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `SELECT COUNT(*) AS total FROM rango_explorador r ${whereSql}`,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_RANGOS_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaRango[]>(
      `
        SELECT r.id_rango_explorador,
               r.nombre_rango,
               r.sellos_minimos,
               COUNT(pt.id_pasaporte_turistico) AS total_pasaportes
        FROM rango_explorador r
        LEFT JOIN pasaporte_turistico pt ON pt.id_rango_explorador = r.id_rango_explorador
        ${whereSql}
        GROUP BY r.id_rango_explorador, r.nombre_rango, r.sellos_minimos
        ORDER BY ${columnaOrden} ${order}, r.id_rango_explorador ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => ({
        id: Number(f.id_rango_explorador),
        nombreRango: f.nombre_rango,
        sellosMinimos: Number(f.sellos_minimos),
        totalPasaportes: Number(f.total_pasaportes ?? 0),
      })),
      total,
      { page, limit, sortBy, order },
    );
  }

  async crearRango(dto: CrearRangoDto): Promise<RangoExploradorCatalogoItem> {
    try {
      const filas = await this.dataSource.query<{ id_rango_explorador: string | number }[]>(
        `
          INSERT INTO rango_explorador (nombre_rango, sellos_minimos)
          VALUES ($1, $2)
          RETURNING id_rango_explorador
        `,
        [dto.nombreRango, dto.sellosMinimos],
      );
      return this.obtenerRangoPorId(Number(filas[0].id_rango_explorador));
    } catch (error) {
      this.traducirConflictoRango(error);
      throw error;
    }
  }

  async actualizarRango(id: number, dto: ActualizarRangoDto): Promise<RangoExploradorCatalogoItem> {
    const actual = await this.obtenerRangoPorId(id);

    if (actual.sellosMinimos === 0 && dto.sellosMinimos !== undefined && dto.sellosMinimos !== 0) {
      throw new BadRequestException(
        'Debe conservarse el umbral base de 0 sellos mínimos para los visitantes nuevos ([RR-62]).',
      );
    }

    const sets: string[] = [];
    const params: unknown[] = [];

    if (dto.nombreRango !== undefined) {
      params.push(dto.nombreRango);
      sets.push(`nombre_rango = $${params.length}`);
    }
    if (dto.sellosMinimos !== undefined) {
      params.push(dto.sellosMinimos);
      sets.push(`sellos_minimos = $${params.length}`);
    }

    if (sets.length > 0) {
      params.push(id);
      try {
        await this.dataSource.query(
          `UPDATE rango_explorador SET ${sets.join(', ')} WHERE id_rango_explorador = $${params.length}`,
          params,
        );
      } catch (error) {
        this.traducirConflictoRango(error);
        throw error;
      }
    }

    return this.obtenerRangoPorId(id);
  }

  async eliminarRango(id: number): Promise<MensajeEliminacionCatalogo> {
    const actual = await this.obtenerRangoPorId(id);
    if (actual.sellosMinimos === 0) {
      throw new ConflictException(
        'No se puede eliminar el rango inicial de 0 sellos porque es requerido al abrir nuevos pasaportes ([RR-62]).',
      );
    }
    if (actual.totalPasaportes > 0) {
      throw new ConflictException(
        `No se puede eliminar el rango "${actual.nombreRango}" porque está asignado a ${actual.totalPasaportes} pasaporte(s).`,
      );
    }

    try {
      await this.dataSource.query(`DELETE FROM rango_explorador WHERE id_rango_explorador = $1`, [
        id,
      ]);
    } catch (error) {
      if (esCodigoPg(error, '23503')) {
        throw new ConflictException('El rango está en uso por pasaportes turísticos.');
      }
      throw error;
    }

    return {
      mensaje: `Rango "${actual.nombreRango}" eliminado correctamente.`,
      id,
    };
  }

  // =========================================================================
  // CATÁLOGO DE INSIGNIAS TURÍSTICAS ([REQ-31], [RR-66])
  // =========================================================================

  async listarInsignias(
    consulta: ConsultarInsigniasDto,
  ): Promise<ResultadoPaginado<InsigniaCatalogoItem>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 20;
    const sortBy: SortInsignia = consulta.sortBy ?? 'titulo';
    const order = consulta.order ?? 'ASC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (consulta.tipoRegla) {
      params.push(consulta.tipoRegla);
      condiciones.push(`i.tipo_regla = $${params.length}`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`
        (i.titulo_insignia ILIKE $${idx}
         OR i.descripcion ILIKE $${idx}
         OR COALESCE(i.categoria_requerida, '') ILIKE $${idx}
         OR COALESCE(rt.nombre_recorrido, '') ILIKE $${idx})
      `);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';
    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM insignia_turistica i
        LEFT JOIN ruta_turistica rt ON rt.id_ruta_turistica = i.id_ruta_turistica
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_INSIGNIAS_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaInsigniaProgreso[]>(
      `
        SELECT i.id_insignia_turistica,
               i.titulo_insignia,
               i.descripcion,
               i.icono,
               i.tipo_regla,
               i.categoria_requerida,
               i.cantidad_sellos,
               i.id_ruta_turistica,
               rt.nombre_recorrido,
               COUNT(l.id_logro) AS total_obtenidas
        FROM insignia_turistica i
        LEFT JOIN ruta_turistica rt ON rt.id_ruta_turistica = i.id_ruta_turistica
        LEFT JOIN logro l ON l.id_insignia_turistica = i.id_insignia_turistica
        ${whereSql}
        GROUP BY i.id_insignia_turistica, i.titulo_insignia, i.descripcion, i.icono,
                 i.tipo_regla, i.categoria_requerida, i.cantidad_sellos,
                 i.id_ruta_turistica, rt.nombre_recorrido
        ORDER BY ${columnaOrden} ${order}, i.id_insignia_turistica ASC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearInsigniaCatalogo(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async crearInsignia(dto: CrearInsigniaDto): Promise<InsigniaCatalogoItem> {
    const regla = await this.normalizarYValidarReglaInsignia({
      tipoRegla: dto.tipoRegla,
      categoriaRequerida: dto.categoriaRequerida ?? null,
      cantidadSellos: dto.cantidadSellos ?? null,
      idRutaTuristica: dto.idRutaTuristica ?? null,
    });

    const icono = dto.icono && dto.icono.trim().length > 0 ? dto.icono.trim() : 'workspace_premium';

    try {
      const filas = await this.dataSource.query<{ id_insignia_turistica: string | number }[]>(
        `
          INSERT INTO insignia_turistica (
            titulo_insignia,
            descripcion,
            icono,
            tipo_regla,
            categoria_requerida,
            cantidad_sellos,
            id_ruta_turistica
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id_insignia_turistica
        `,
        [
          dto.tituloInsignia,
          dto.descripcion,
          icono,
          regla.tipoRegla,
          regla.categoriaRequerida,
          regla.cantidadSellos,
          regla.idRutaTuristica,
        ],
      );
      return this.obtenerInsigniaPorId(Number(filas[0].id_insignia_turistica));
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException('Ya existe una insignia turística registrada con ese título.');
      }
      throw error;
    }
  }

  async actualizarInsignia(
    id: number,
    dto: ActualizarInsigniaDto,
  ): Promise<InsigniaCatalogoItem> {
    const actual = await this.obtenerInsigniaPorId(id);

    const tipoRegla = dto.tipoRegla ?? actual.tipoRegla;
    const regla = await this.normalizarYValidarReglaInsignia({
      tipoRegla,
      categoriaRequerida:
        dto.categoriaRequerida !== undefined ? dto.categoriaRequerida : actual.categoriaRequerida,
      cantidadSellos:
        dto.cantidadSellos !== undefined ? dto.cantidadSellos : actual.cantidadSellos,
      idRutaTuristica:
        dto.idRutaTuristica !== undefined ? dto.idRutaTuristica : actual.idRutaTuristica,
    });

    const titulo = dto.tituloInsignia ?? actual.tituloInsignia;
    const descripcion = dto.descripcion ?? actual.descripcion;
    const icono = dto.icono ?? actual.icono;

    try {
      await this.dataSource.query(
        `
          UPDATE insignia_turistica
          SET titulo_insignia = $1,
              descripcion = $2,
              icono = $3,
              tipo_regla = $4,
              categoria_requerida = $5,
              cantidad_sellos = $6,
              id_ruta_turistica = $7
          WHERE id_insignia_turistica = $8
        `,
        [
          titulo,
          descripcion,
          icono,
          regla.tipoRegla,
          regla.categoriaRequerida,
          regla.cantidadSellos,
          regla.idRutaTuristica,
          id,
        ],
      );
    } catch (error) {
      if (esCodigoPg(error, '23505')) {
        throw new ConflictException('Ya existe una insignia turística registrada con ese título.');
      }
      throw error;
    }

    return this.obtenerInsigniaPorId(id);
  }

  async eliminarInsignia(id: number): Promise<MensajeEliminacionCatalogo> {
    const actual = await this.obtenerInsigniaPorId(id);
    if (actual.totalObtenidas > 0) {
      throw new ConflictException(
        `No se puede eliminar la insignia "${actual.tituloInsignia}" porque ya fue otorgada a ${actual.totalObtenidas} pasaporte(s).`,
      );
    }

    try {
      await this.dataSource.query(
        `DELETE FROM insignia_turistica WHERE id_insignia_turistica = $1`,
        [id],
      );
    } catch (error) {
      if (esCodigoPg(error, '23503')) {
        throw new ConflictException('La insignia ya posee logros asociados.');
      }
      throw error;
    }

    return {
      mensaje: `Insignia "${actual.tituloInsignia}" eliminada correctamente.`,
      id,
    };
  }

  async listarRutasCatalogo(): Promise<RutaCatalogoLigera[]> {
    const filas = await this.dataSource.query<
      { id_ruta_turistica: string | number; nombre_recorrido: string; estado_ruta: string }[]
    >(
      `
        SELECT id_ruta_turistica, nombre_recorrido, estado_ruta
        FROM ruta_turistica
        WHERE estado_ruta = 'activa'
        ORDER BY nombre_recorrido ASC
      `,
    );

    return filas.map((f) => ({
      id: Number(f.id_ruta_turistica),
      nombreRecorrido: f.nombre_recorrido,
      estadoRuta: f.estado_ruta,
    }));
  }

  // =========================================================================
  // UTILIDADES PRIVADAS
  // =========================================================================

  private async construirInsigniaMasCercana(
    idVisitante: number,
    insignias: InsigniaConProgreso[],
  ): Promise<InsigniaMasCercana | null> {
    const pendientes = insignias.filter((i) => !i.obtenida);
    if (pendientes.length === 0) {
      return null;
    }

    pendientes.sort((a, b) => {
      const ratioA = a.progresoActual / Math.max(1, a.progresoObjetivo);
      const ratioB = b.progresoActual / Math.max(1, b.progresoObjetivo);
      if (ratioB !== ratioA) {
        return ratioB - ratioA;
      }
      const faltanteA = a.progresoObjetivo - a.progresoActual;
      const faltanteB = b.progresoObjetivo - b.progresoActual;
      if (faltanteA !== faltanteB) {
        return faltanteA - faltanteB;
      }
      return a.id - b.id;
    });

    const candidata = pendientes[0];
    let hitosFaltantes: HitoSugeridoFaltante[] = [];

    if (candidata.tipoRegla === 'categoría' && candidata.categoriaRequerida) {
      const filas = await this.dataSource.query<
        {
          id_hito: string | number;
          nombre_hito: string;
          nombre_parroquia: string;
          nombre_municipio: string;
          nombre_estado: string;
        }[]
      >(
        `
          SELECT h.id_hito, h.nombre_hito, pa.nombre_parroquia, m.nombre_municipio, e.nombre_estado
          FROM hito h
          INNER JOIN hito_categoria hc ON hc.id_hito = h.id_hito
          INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
          INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          WHERE hc.categoria = $1
            AND h.estado_operativo <> 'cerrado permanentemente'
            AND NOT EXISTS (
              SELECT 1 FROM paso p
              WHERE p.id_visitante = $2 AND p.id_hito = h.id_hito AND p.validado = TRUE
            )
          ORDER BY h.nombre_hito ASC
          LIMIT 5
        `,
        [candidata.categoriaRequerida, idVisitante],
      );
      hitosFaltantes = filas.map((f) => ({
        idHito: Number(f.id_hito),
        nombreHito: f.nombre_hito,
        parroquia: f.nombre_parroquia,
        municipio: f.nombre_municipio,
        estado: f.nombre_estado,
      }));
    } else if (candidata.tipoRegla === 'ruta' && candidata.idRutaTuristica !== null) {
      const filas = await this.dataSource.query<
        {
          id_hito: string | number;
          nombre_hito: string;
          nombre_parroquia: string;
          nombre_municipio: string;
          nombre_estado: string;
        }[]
      >(
        `
          SELECT h.id_hito, h.nombre_hito, pa.nombre_parroquia, m.nombre_municipio, e.nombre_estado
          FROM conforma c
          INNER JOIN hito h ON h.id_hito = c.id_hito
          INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
          INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          WHERE c.id_ruta_turistica = $1
            AND NOT EXISTS (
              SELECT 1 FROM paso p
              WHERE p.id_visitante = $2 AND p.id_hito = h.id_hito AND p.validado = TRUE
            )
          ORDER BY c.orden ASC
          LIMIT 5
        `,
        [candidata.idRutaTuristica, idVisitante],
      );
      hitosFaltantes = filas.map((f) => ({
        idHito: Number(f.id_hito),
        nombreHito: f.nombre_hito,
        parroquia: f.nombre_parroquia,
        municipio: f.nombre_municipio,
        estado: f.nombre_estado,
      }));
    }

    return {
      id: candidata.id,
      titulo: candidata.titulo,
      tipoRegla: candidata.tipoRegla,
      categoriaRequerida: candidata.categoriaRequerida,
      idRutaTuristica: candidata.idRutaTuristica,
      nombreRecorrido: candidata.nombreRecorrido,
      progresoActual: candidata.progresoActual,
      progresoObjetivo: candidata.progresoObjetivo,
      hitosFaltantes,
    };
  }

  private async obtenerRangoPorId(id: number): Promise<RangoExploradorCatalogoItem> {
    const filas = await this.dataSource.query<FilaRango[]>(
      `
        SELECT r.id_rango_explorador,
               r.nombre_rango,
               r.sellos_minimos,
               COUNT(pt.id_pasaporte_turistico) AS total_pasaportes
        FROM rango_explorador r
        LEFT JOIN pasaporte_turistico pt ON pt.id_rango_explorador = r.id_rango_explorador
        WHERE r.id_rango_explorador = $1
        GROUP BY r.id_rango_explorador, r.nombre_rango, r.sellos_minimos
        LIMIT 1
      `,
      [id],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró el rango de explorador especificado.');
    }
    return {
      id: Number(filas[0].id_rango_explorador),
      nombreRango: filas[0].nombre_rango,
      sellosMinimos: Number(filas[0].sellos_minimos),
      totalPasaportes: Number(filas[0].total_pasaportes ?? 0),
    };
  }

  private async obtenerInsigniaPorId(id: number): Promise<InsigniaCatalogoItem> {
    const filas = await this.dataSource.query<FilaInsigniaProgreso[]>(
      `
        SELECT i.id_insignia_turistica,
               i.titulo_insignia,
               i.descripcion,
               i.icono,
               i.tipo_regla,
               i.categoria_requerida,
               i.cantidad_sellos,
               i.id_ruta_turistica,
               rt.nombre_recorrido,
               COUNT(l.id_logro) AS total_obtenidas
        FROM insignia_turistica i
        LEFT JOIN ruta_turistica rt ON rt.id_ruta_turistica = i.id_ruta_turistica
        LEFT JOIN logro l ON l.id_insignia_turistica = i.id_insignia_turistica
        WHERE i.id_insignia_turistica = $1
        GROUP BY i.id_insignia_turistica, i.titulo_insignia, i.descripcion, i.icono,
                 i.tipo_regla, i.categoria_requerida, i.cantidad_sellos,
                 i.id_ruta_turistica, rt.nombre_recorrido
        LIMIT 1
      `,
      [id],
    );
    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la insignia turística especificada.');
    }
    return this.mapearInsigniaCatalogo(filas[0]);
  }

  private async normalizarYValidarReglaInsignia(entrada: {
    tipoRegla: TipoReglaInsignia;
    categoriaRequerida: string | null;
    cantidadSellos: number | null;
    idRutaTuristica: number | null;
  }): Promise<{
    tipoRegla: TipoReglaInsignia;
    categoriaRequerida: string | null;
    cantidadSellos: number | null;
    idRutaTuristica: number | null;
  }> {
    if (entrada.tipoRegla === 'categoría') {
      const cat = (entrada.categoriaRequerida ?? '').trim().toLowerCase();
      if (!cat) {
        throw new BadRequestException(
          '[RR-66] Una insignia por categoría requiere indicar categoriaRequerida.',
        );
      }
      if (entrada.cantidadSellos === null || entrada.cantidadSellos < 1) {
        throw new BadRequestException(
          '[RR-66] Una insignia por categoría requiere cantidadSellos mayor o igual a 1.',
        );
      }
      return {
        tipoRegla: 'categoría',
        categoriaRequerida: cat,
        cantidadSellos: entrada.cantidadSellos,
        idRutaTuristica: null,
      };
    }

    if (entrada.idRutaTuristica === null || entrada.idRutaTuristica < 1) {
      throw new BadRequestException(
        '[RR-66] Una insignia por ruta requiere seleccionar idRutaTuristica.',
      );
    }

    const rutas = await this.dataSource.query<{ id_ruta_turistica: string | number }[]>(
      `SELECT id_ruta_turistica FROM ruta_turistica WHERE id_ruta_turistica = $1 LIMIT 1`,
      [entrada.idRutaTuristica],
    );
    if (rutas.length === 0) {
      throw new BadRequestException('La ruta turística seleccionada para la insignia no existe.');
    }

    return {
      tipoRegla: 'ruta',
      categoriaRequerida: null,
      cantidadSellos: null,
      idRutaTuristica: entrada.idRutaTuristica,
    };
  }

  private traducirConflictoRango(error: unknown): void {
    if (!esCodigoPg(error, '23505')) {
      return;
    }
    const constraint = obtenerConstraintPg(error);
    if (constraint?.includes('sellos')) {
      throw new ConflictException(
        '[RR-61] Ya existe otro rango con esa misma cantidad de sellos mínimos.',
      );
    }
    throw new ConflictException('Ya existe un rango de explorador con ese nombre o umbral.');
  }

  private mapearInsigniaCatalogo(f: FilaInsigniaProgreso): InsigniaCatalogoItem {
    return {
      id: Number(f.id_insignia_turistica),
      tituloInsignia: f.titulo_insignia,
      descripcion: f.descripcion,
      icono: f.icono,
      tipoRegla: f.tipo_regla,
      categoriaRequerida: f.categoria_requerida ?? null,
      cantidadSellos: f.cantidad_sellos !== null ? Number(f.cantidad_sellos) : null,
      idRutaTuristica: f.id_ruta_turistica !== null ? Number(f.id_ruta_turistica) : null,
      nombreRecorrido: f.nombre_recorrido ?? null,
      totalObtenidas: Number(f.total_obtenidas ?? 0),
    };
  }
}
