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
  CanjearCredencialDto,
  ConsultarCredencialesDto,
  CrearCredencialDto,
  SortCredencial,
} from '../dto/credencial.dto.js';
import type {
  CatalogosDestinosCredencial,
  CredencialItem,
  EstadoPase,
  ExperienciaVigenteCatalogoItem,
  HitoPagadoCatalogoItem,
  HorarioDestinoResumen,
  PromocionVigenteItem,
  VerificacionCredencialRespuesta,
} from '../models/credencial.model.js';

interface FilaCredencial {
  id_credencial_digital: string | number;
  codigo_credencial: string;
  fecha_credencial: Date | string;
  hora_credencial: string;
  monto_abonado: string | number;
  cantidad_beneficiarios: string | number;
  estado_pase: EstadoPase;
  id_visitante: string | number;
  nombre_visitante: string;
  cedula_pasaporte: string;
  id_hito: string | number | null;
  nombre_hito: string | null;
  id_experiencia_turistica: string | number | null;
  titulo_experiencia: string | null;
  codigo_promocional: string | null;
  id_perfil_valida: string | number | null;
  validador_nombre: string | null;
  fecha_hora_canje: Date | string | null;
}

interface FilaVerificacion extends FilaCredencial {
  especificaciones_accesibilidad: string | null;
  id_guia_exp: string | number | null;
  guia_etiqueta: string | null;
  id_comercio_exp: string | number | null;
  comercio_razon_social: string | null;
  id_ruta_exp: string | number | null;
  nombre_recorrido_exp: string | null;
}

interface FilaTotal {
  total: string | number;
}

const ORDEN_CREDENCIALES_SQL: Record<SortCredencial, string> = {
  fechaCredencial: 'cd.fecha_credencial',
  codigo: 'cd.codigo_credencial',
  montoAbonado: 'cd.monto_abonado',
  estadoPase: 'cd.estado_pase',
  fechaHoraCanje: 'cd.fecha_hora_canje',
  id: 'cd.id_credencial_digital',
};

/**
 * Servicio de Credenciales Digitales (`[REQ-16]`, `[REQ-17]`, `[REQ-29]`, `[RR-31]`..`[RR-37]`).
 */
@Injectable()
export class CredencialesService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async listarCredenciales(
    consulta: ConsultarCredencialesDto,
    usuario: UsuarioSesion,
  ): Promise<ResultadoPaginado<CredencialItem>> {
    const page = consulta.page ?? 1;
    const limit = consulta.limit ?? 20;
    const sortBy: SortCredencial = consulta.sortBy ?? 'fechaCredencial';
    const order = consulta.order ?? 'DESC';
    const offset = (page - 1) * limit;

    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (usuario.rol === Rol.VISITANTE) {
      params.push(usuario.id);
      condiciones.push(`cd.id_visitante = $${params.length}`);
    } else if (usuario.rol === Rol.GUIA || usuario.rol === Rol.COMERCIO) {
      const idPerfilActor = await this.resolverIdPerfilValidador(usuario);
      params.push(idPerfilActor);
      const idxPerfil = params.length;
      params.push(usuario.id);
      const idxActor = params.length;

      if (usuario.rol === Rol.GUIA) {
        // [RR-34] obliga id_perfil_valida IS NULL cuando estado_pase <> 'canjeado':
        // incluimos credenciales de hitos (cd.id_hito IS NOT NULL) para auditar emitidas, canceladas y vencidas en punto de control.
        condiciones.push(
          `(cd.id_perfil_valida = $${idxPerfil} OR et.id_guia = $${idxActor} OR cd.id_hito IS NOT NULL)`,
        );
      } else {
        condiciones.push(
          `(cd.id_perfil_valida = $${idxPerfil} OR et.id_comercio = $${idxActor} OR cd.id_hito IS NOT NULL)`,
        );
      }
    } else if (consulta.idVisitante !== undefined) {
      params.push(consulta.idVisitante);
      condiciones.push(`cd.id_visitante = $${params.length}`);
    }

    if (consulta.estadoPase) {
      params.push(consulta.estadoPase);
      condiciones.push(`cd.estado_pase = $${params.length}`);
    }

    if (consulta.tipoDestino === 'hito') {
      condiciones.push(`cd.id_hito IS NOT NULL`);
    } else if (consulta.tipoDestino === 'experiencia') {
      condiciones.push(`cd.id_experiencia_turistica IS NOT NULL`);
    }

    if (consulta.desde) {
      params.push(consulta.desde);
      condiciones.push(`CAST(cd.fecha_credencial AS DATE) >= CAST($${params.length} AS DATE)`);
    }

    if (consulta.hasta) {
      params.push(consulta.hasta);
      condiciones.push(`CAST(cd.fecha_credencial AS DATE) <= CAST($${params.length} AS DATE)`);
    }

    if (consulta.q) {
      params.push(`%${consulta.q}%`);
      const idx = params.length;
      condiciones.push(`
        (cd.codigo_credencial ILIKE $${idx}
         OR COALESCE(h.nombre_hito, '') ILIKE $${idx}
         OR COALESCE(et.titulo, '') ILIKE $${idx}
         OR (v.nombres || ' ' || v.apellidos) ILIKE $${idx}
         OR v.cedula_pasaporte ILIKE $${idx})
      `);
    }

    const whereSql = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const filasTotal = await this.dataSource.query<FilaTotal[]>(
      `
        SELECT COUNT(*) AS total
        FROM credencial_digital cd
        INNER JOIN visitante v ON v.id_visitante = cd.id_visitante
        LEFT JOIN hito h ON h.id_hito = cd.id_hito
        LEFT JOIN experiencia_turistica et
          ON et.id_experiencia_turistica = cd.id_experiencia_turistica
        ${whereSql}
      `,
      params,
    );
    const total = Number(filasTotal[0]?.total ?? 0);

    const columnaOrden = ORDEN_CREDENCIALES_SQL[sortBy];
    const indiceLimit = params.length + 1;
    const indiceOffset = params.length + 2;

    const filas = await this.dataSource.query<FilaCredencial[]>(
      `
        SELECT cd.id_credencial_digital,
               cd.codigo_credencial,
               cd.fecha_credencial,
               TO_CHAR(cd.hora_credencial, 'HH24:MI:SS') AS hora_credencial,
               cd.monto_abonado,
               cd.cantidad_beneficiarios,
               cd.estado_pase,
               cd.id_visitante,
               (v.nombres || ' ' || v.apellidos) AS nombre_visitante,
               v.cedula_pasaporte,
               cd.id_hito,
               h.nombre_hito,
               cd.id_experiencia_turistica,
               et.titulo AS titulo_experiencia,
               et.codigo_promocional,
               cd.id_perfil_valida,
               COALESCE(
                 cval.razon_social,
                 CASE
                   WHEN gval.id_guia IS NOT NULL THEN gval.acreditacion || ' (' || gval.rtn || ')'
                   ELSE NULL
                 END
               ) AS validador_nombre,
               cd.fecha_hora_canje
        FROM credencial_digital cd
        INNER JOIN visitante v ON v.id_visitante = cd.id_visitante
        LEFT JOIN hito h ON h.id_hito = cd.id_hito
        LEFT JOIN experiencia_turistica et
          ON et.id_experiencia_turistica = cd.id_experiencia_turistica
        LEFT JOIN guia gval ON gval.id_perfil = cd.id_perfil_valida
        LEFT JOIN comercio cval ON cval.id_perfil = cd.id_perfil_valida
        ${whereSql}
        ORDER BY ${columnaOrden} ${order}, cd.id_credencial_digital DESC
        LIMIT $${indiceLimit} OFFSET $${indiceOffset}
      `,
      [...params, limit, offset],
    );

    return paginar(
      filas.map((f) => this.mapearCredencial(f)),
      total,
      { page, limit, sortBy, order },
    );
  }

  async obtenerCatalogosDestinos(): Promise<CatalogosDestinosCredencial> {
    const [hitosFilas, horariosFilas, experienciasFilas] = await Promise.all([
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
                 pa.nombre_parroquia,
                 m.nombre_municipio,
                 e.nombre_estado,
                 h.estado_operativo
          FROM hito h
          INNER JOIN parroquia pa ON pa.id_parroquia = h.id_parroquia
          INNER JOIN municipio m ON m.id_municipio = pa.id_municipio
          INNER JOIN estado e ON e.id_estado = m.id_estado
          WHERE h.libre_acceso = FALSE
            AND h.estado_operativo <> 'cerrado permanentemente'
          ORDER BY h.nombre_hito ASC
        `,
      ),
      this.dataSource.query<
        {
          id_hito: string | number;
          dia_semana: string;
          hora_apertura: string;
          hora_cierre: string;
          dia_especial: boolean;
          fecha: Date | string | null;
        }[]
      >(
        `
          SELECT cc.id_hito,
                 ho.dia_semana,
                 TO_CHAR(ho.hora_apertura, 'HH24:MI') AS hora_apertura,
                 TO_CHAR(ho.hora_cierre, 'HH24:MI') AS hora_cierre,
                 cc.dia_especial,
                 cc.fecha
          FROM cuenta_con cc
          INNER JOIN horario ho ON ho.id_horario = cc.id_horario
          INNER JOIN hito h ON h.id_hito = cc.id_hito
          WHERE h.libre_acceso = FALSE
          ORDER BY cc.id_hito ASC, cc.dia_especial DESC, ho.dia_semana ASC, ho.hora_apertura ASC
        `,
      ),
      this.dataSource.query<
        {
          id_experiencia_turistica: string | number;
          titulo: string;
          descripcion: string | null;
          precio_total: string | number;
          cupo_maximo_por_grupo: string | number;
          porcentaje_descuento: string | number;
          fecha_activacion: Date | string;
          fecha_vencimiento: Date | string;
          codigo_promocional: string | null;
          id_ruta_turistica: string | number;
          nombre_recorrido: string;
          id_guia: string | number;
          guia_etiqueta: string;
          id_comercio: string | number;
          razon_social: string;
        }[]
      >(
        `
          SELECT et.id_experiencia_turistica,
                 et.titulo,
                 et.descripcion,
                 et.precio_total,
                 et.cupo_maximo_por_grupo,
                 et.porcentaje_descuento,
                 et.fecha_activacion,
                 et.fecha_vencimiento,
                 et.codigo_promocional,
                 et.id_ruta_turistica,
                 rt.nombre_recorrido,
                 g.id_guia,
                 (g.acreditacion || ' (' || g.rtn || ')') AS guia_etiqueta,
                 c.id_comercio,
                 c.razon_social
          FROM experiencia_turistica et
          INNER JOIN ruta_turistica rt ON rt.id_ruta_turistica = et.id_ruta_turistica
          INNER JOIN guia g ON g.id_guia = et.id_guia
          INNER JOIN comercio c ON c.id_comercio = et.id_comercio
          WHERE CAST(et.fecha_vencimiento AS DATE) >= CURRENT_DATE
          ORDER BY et.fecha_vencimiento ASC, et.titulo ASC
        `,
      ),
    ]);

    const horariosPorHito = new Map<number, HorarioDestinoResumen[]>();
    for (const hor of horariosFilas) {
      const idHito = Number(hor.id_hito);
      const lista = horariosPorHito.get(idHito) ?? [];
      lista.push({
        diaSemana: hor.dia_semana,
        horaApertura: String(hor.hora_apertura),
        horaCierre: String(hor.hora_cierre),
        diaEspecial: Boolean(hor.dia_especial),
        fecha: hor.fecha ? new Date(hor.fecha).toISOString().slice(0, 10) : null,
      });
      horariosPorHito.set(idHito, lista);
    }

    const hitosPagados: HitoPagadoCatalogoItem[] = hitosFilas.map((h) => ({
      id: Number(h.id_hito),
      nombre: h.nombre_hito,
      parroquia: h.nombre_parroquia,
      municipio: h.nombre_municipio,
      estado: h.nombre_estado,
      estadoOperativo: h.estado_operativo,
      horarios: horariosPorHito.get(Number(h.id_hito)) ?? [],
    }));

    const experienciasVigentes: ExperienciaVigenteCatalogoItem[] = experienciasFilas.map((e) => ({
      id: Number(e.id_experiencia_turistica),
      titulo: e.titulo,
      descripcion: e.descripcion ?? null,
      precioTotal: Number(e.precio_total),
      cupoMaximoPorGrupo: Number(e.cupo_maximo_por_grupo),
      porcentajeDescuento: Number(e.porcentaje_descuento),
      fechaActivacion: new Date(e.fecha_activacion).toISOString(),
      fechaVencimiento: new Date(e.fecha_vencimiento).toISOString(),
      codigoPromocional: e.codigo_promocional ?? null,
      idRutaTuristica: Number(e.id_ruta_turistica),
      nombreRecorrido: e.nombre_recorrido,
      idGuia: Number(e.id_guia),
      guiaEtiqueta: e.guia_etiqueta,
      idComercio: Number(e.id_comercio),
      comercioRazonSocial: e.razon_social,
    }));

    return { hitosPagados, experienciasVigentes };
  }

  async emitirCredencial(
    dto: CrearCredencialDto,
    usuario: UsuarioSesion,
  ): Promise<CredencialItem> {
    const tieneHito = dto.idHito !== undefined && dto.idHito !== null;
    const tieneExp =
      dto.idExperienciaTuristica !== undefined && dto.idExperienciaTuristica !== null;

    if (tieneHito === tieneExp) {
      throw new BadRequestException(
        '[RR-31] La credencial debe asociarse exactamente a un hito pagado o a una experiencia turística.',
      );
    }

    const idVisitante = usuario.rol === Rol.VISITANTE ? usuario.id : dto.idVisitante;
    if (!idVisitante) {
      throw new BadRequestException(
        'Debes indicar el visitante titular al emitir una credencial desde administración.',
      );
    }

    if (usuario.rol !== Rol.VISITANTE) {
      const vis = await this.dataSource.query<{ id_visitante: string | number }[]>(
        `SELECT id_visitante FROM visitante WHERE id_visitante = $1 LIMIT 1`,
        [idVisitante],
      );
      if (vis.length === 0) {
        throw new NotFoundException('No se encontró el visitante especificado.');
      }
    }

    const horaNormalizada =
      dto.horaCredencial.length === 5 ? `${dto.horaCredencial}:00` : dto.horaCredencial;

    const anio = dto.fechaCredencial.slice(0, 4);

    const idCredencial = await this.dataSource.transaction(async (manager) => {
      const seqFilas = await manager.query<{ id: string | number }[]>(
        `SELECT nextval('seq_credencial_digital') AS id`,
      );
      const nuevoId = Number(seqFilas[0].id);
      const codigoCredencial = `CRED-${anio}-${String(nuevoId).padStart(4, '0')}`;

      await manager.query(
        `
          INSERT INTO credencial_digital (
            id_credencial_digital,
            codigo_credencial,
            fecha_credencial,
            hora_credencial,
            monto_abonado,
            cantidad_beneficiarios,
            estado_pase,
            id_visitante,
            id_hito,
            id_experiencia_turistica
          )
          VALUES ($1, $2, $3::timestamp, $4::time(0), $5, $6, 'emitido', $7, $8, $9)
        `,
        [
          nuevoId,
          codigoCredencial,
          dto.fechaCredencial,
          horaNormalizada,
          dto.montoAbonado,
          dto.cantidadBeneficiarios,
          idVisitante,
          tieneHito ? dto.idHito : null,
          tieneExp ? dto.idExperienciaTuristica : null,
        ],
      );

      return nuevoId;
    });

    return this.obtenerCredencialPorId(idCredencial);
  }

  async cancelarCredencial(id: number, usuario: UsuarioSesion): Promise<CredencialItem> {
    const actual = await this.obtenerCredencialPorId(id);

    if (usuario.rol === Rol.VISITANTE && actual.idVisitante !== usuario.id) {
      throw new ForbiddenException('Solo el visitante titular puede cancelar esta credencial.');
    }

    if (
      (usuario.rol === Rol.GUIA || usuario.rol === Rol.COMERCIO) &&
      actual.idExperienciaTuristica !== null
    ) {
      const filasExp = await this.dataSource.query<{ id_guia: string; id_comercio: string }[]>(
        `SELECT id_guia, id_comercio FROM experiencia_turistica WHERE id_experiencia_turistica = $1 LIMIT 1`,
        [actual.idExperienciaTuristica],
      );
      const exp = filasExp[0];
      const autorizado =
        exp !== undefined &&
        ((usuario.rol === Rol.GUIA && Number(exp.id_guia) === usuario.id) ||
          (usuario.rol === Rol.COMERCIO && Number(exp.id_comercio) === usuario.id));
      if (!autorizado) {
        throw new ForbiddenException(
          'Solo el guía o comercio titular de la experiencia puede cancelar esta credencial.',
        );
      }
    }

    if (actual.estadoPase !== 'emitido') {
      throw new ConflictException(
        `Solo se pueden cancelar credenciales en estado emitido (estado actual: ${actual.estadoPase}).`,
      );
    }

    await this.dataSource.query(
      `UPDATE credencial_digital SET estado_pase = 'cancelado' WHERE id_credencial_digital = $1`,
      [id],
    );

    return this.obtenerCredencialPorId(id);
  }

  async marcarVencida(id: number): Promise<CredencialItem> {
    const actual = await this.obtenerCredencialPorId(id);

    if (actual.estadoPase !== 'emitido') {
      throw new ConflictException(
        `Solo se pueden marcar como vencidas credenciales en estado emitido (estado actual: ${actual.estadoPase}).`,
      );
    }

    await this.dataSource.query(
      `UPDATE credencial_digital SET estado_pase = 'vencido' WHERE id_credencial_digital = $1`,
      [id],
    );

    return this.obtenerCredencialPorId(id);
  }

  async verificarPorCodigo(
    codigo: string,
    usuario: UsuarioSesion,
  ): Promise<VerificacionCredencialRespuesta> {
    const limpio = codigo.trim().toUpperCase();
    const filas = await this.dataSource.query<FilaVerificacion[]>(
      `
        SELECT cd.id_credencial_digital,
               cd.codigo_credencial,
               cd.fecha_credencial,
               TO_CHAR(cd.hora_credencial, 'HH24:MI:SS') AS hora_credencial,
               cd.monto_abonado,
               cd.cantidad_beneficiarios,
               cd.estado_pase,
               cd.id_visitante,
               (v.nombres || ' ' || v.apellidos) AS nombre_visitante,
               v.cedula_pasaporte,
               v.especificaciones_accesibilidad,
               cd.id_hito,
               h.nombre_hito,
               cd.id_experiencia_turistica,
               et.titulo AS titulo_experiencia,
               et.codigo_promocional,
               et.id_guia AS id_guia_exp,
               (gexp.acreditacion || ' (' || gexp.rtn || ')') AS guia_etiqueta,
               et.id_comercio AS id_comercio_exp,
               cexp.razon_social AS comercio_razon_social,
               et.id_ruta_turistica AS id_ruta_exp,
               rtexp.nombre_recorrido AS nombre_recorrido_exp,
               cd.id_perfil_valida,
               COALESCE(
                 cval.razon_social,
                 CASE
                   WHEN gval.id_guia IS NOT NULL THEN gval.acreditacion || ' (' || gval.rtn || ')'
                   ELSE NULL
                 END
               ) AS validador_nombre,
               cd.fecha_hora_canje
        FROM credencial_digital cd
        INNER JOIN visitante v ON v.id_visitante = cd.id_visitante
        LEFT JOIN hito h ON h.id_hito = cd.id_hito
        LEFT JOIN experiencia_turistica et
          ON et.id_experiencia_turistica = cd.id_experiencia_turistica
        LEFT JOIN guia gexp ON gexp.id_guia = et.id_guia
        LEFT JOIN comercio cexp ON cexp.id_comercio = et.id_comercio
        LEFT JOIN ruta_turistica rtexp ON rtexp.id_ruta_turistica = et.id_ruta_turistica
        LEFT JOIN guia gval ON gval.id_perfil = cd.id_perfil_valida
        LEFT JOIN comercio cval ON cval.id_perfil = cd.id_perfil_valida
        WHERE UPPER(TRIM(cd.codigo_credencial)) = $1
        LIMIT 1
      `,
      [limpio],
    );

    if (filas.length === 0) {
      throw new NotFoundException(`No existe ninguna credencial con el código "${limpio}".`);
    }

    const row = filas[0];
    const credencial = this.mapearCredencial(row);
    const [nombres, ...restoApellidos] = row.nombre_visitante.split(' ');
    const apellidos = restoApellidos.join(' ') || nombres;

    const horariosHito: HorarioDestinoResumen[] =
      credencial.idHito !== null
        ? await this.obtenerHorariosDeHito(credencial.idHito)
        : [];

    const promocionesVigentes = await this.obtenerPromocionesRelacionadas(
      credencial.idHito,
      row.id_ruta_exp !== null ? Number(row.id_ruta_exp) : null,
    );

    let puedeCanjear = true;
    let motivoBloqueo: string | null = null;

    if (credencial.estadoPase !== 'emitido') {
      puedeCanjear = false;
      motivoBloqueo = `La credencial ya se encuentra en estado "${credencial.estadoPase}" y no admite un nuevo canje.`;
    } else if (usuario.rol === Rol.ADMINISTRADOR) {
      puedeCanjear = false;
      motivoBloqueo =
        'El rol administrador solo consulta autenticidad; el canje debe ejecutarlo un guía o comercio en punto de control.';
    } else if (credencial.idExperienciaTuristica !== null) {
      const idGuiaExp = row.id_guia_exp !== null ? Number(row.id_guia_exp) : null;
      const idComercioExp = row.id_comercio_exp !== null ? Number(row.id_comercio_exp) : null;

      if (usuario.rol === Rol.GUIA && usuario.id !== idGuiaExp) {
        puedeCanjear = false;
        motivoBloqueo =
          '[RR-35] Esta credencial de experiencia corresponde a otro guía turístico responsable.';
      } else if (usuario.rol === Rol.COMERCIO && usuario.id !== idComercioExp) {
        puedeCanjear = false;
        motivoBloqueo =
          '[RR-35] Esta credencial de experiencia corresponde a otro comercio aliado responsable.';
      }
    }

    return {
      credencial,
      titular: {
        id: credencial.idVisitante,
        cedulaPasaporte: row.cedula_pasaporte,
        nombres,
        apellidos,
        especificacionesAccesibilidad: row.especificaciones_accesibilidad ?? null,
      },
      horariosHito,
      responsableExperiencia:
        credencial.idExperienciaTuristica !== null &&
        row.id_guia_exp !== null &&
        row.id_comercio_exp !== null
          ? {
              idGuia: Number(row.id_guia_exp),
              guiaEtiqueta: row.guia_etiqueta ?? '',
              idComercio: Number(row.id_comercio_exp),
              comercioRazonSocial: row.comercio_razon_social ?? '',
              nombreRecorrido: row.nombre_recorrido_exp ?? '',
            }
          : null,
      puedeCanjear,
      motivoBloqueo,
      promocionesVigentes,
    };
  }

  async canjearPorCodigo(
    codigo: string,
    dto: CanjearCredencialDto,
    usuario: UsuarioSesion,
  ): Promise<CredencialItem> {
    if (usuario.rol !== Rol.GUIA && usuario.rol !== Rol.COMERCIO) {
      throw new ForbiddenException(
        '[RR-35] Solo un guía turístico o un comercio aliado puede canjear credenciales.',
      );
    }

    const idPerfilValida = await this.resolverIdPerfilValidador(usuario);
    const limpio = codigo.trim().toUpperCase();

    const existentes = await this.dataSource.query<
      { id_credencial_digital: string | number; estado_pase: EstadoPase }[]
    >(
      `
        SELECT id_credencial_digital, estado_pase
        FROM credencial_digital
        WHERE UPPER(TRIM(codigo_credencial)) = $1
        LIMIT 1
      `,
      [limpio],
    );

    if (existentes.length === 0) {
      throw new NotFoundException(`No existe ninguna credencial con el código "${limpio}".`);
    }

    const estadoActual = existentes[0].estado_pase;
    if (estadoActual !== 'emitido') {
      throw new ConflictException(
        `Canje rechazado: la credencial "${limpio}" ya está en estado "${estadoActual}".`,
      );
    }

    const idCredencial = Number(existentes[0].id_credencial_digital);

    const actualizadas = await this.dataSource.query<{ id_credencial_digital: string | number }[]>(
      `
        UPDATE credencial_digital
        SET estado_pase = 'canjeado',
            id_perfil_valida = $1,
            fecha_hora_canje = COALESCE($2::timestamp, CURRENT_TIMESTAMP)
        WHERE id_credencial_digital = $3
          AND estado_pase = 'emitido'
        RETURNING id_credencial_digital
      `,
      [idPerfilValida, dto.fechaHoraCanje ?? null, idCredencial],
    );

    if (actualizadas.length === 0) {
      throw new ConflictException(
        `La credencial "${limpio}" ya fue procesada concurrentemente por otro punto de control.`,
      );
    }

    return this.obtenerCredencialPorId(idCredencial);
  }

  // =========================================================================
  // UTILIDADES PRIVADAS
  // =========================================================================

  private async obtenerCredencialPorId(id: number): Promise<CredencialItem> {
    const filas = await this.dataSource.query<FilaCredencial[]>(
      `
        SELECT cd.id_credencial_digital,
               cd.codigo_credencial,
               cd.fecha_credencial,
               TO_CHAR(cd.hora_credencial, 'HH24:MI:SS') AS hora_credencial,
               cd.monto_abonado,
               cd.cantidad_beneficiarios,
               cd.estado_pase,
               cd.id_visitante,
               (v.nombres || ' ' || v.apellidos) AS nombre_visitante,
               v.cedula_pasaporte,
               cd.id_hito,
               h.nombre_hito,
               cd.id_experiencia_turistica,
               et.titulo AS titulo_experiencia,
               et.codigo_promocional,
               cd.id_perfil_valida,
               COALESCE(
                 cval.razon_social,
                 CASE
                   WHEN gval.id_guia IS NOT NULL THEN gval.acreditacion || ' (' || gval.rtn || ')'
                   ELSE NULL
                 END
               ) AS validador_nombre,
               cd.fecha_hora_canje
        FROM credencial_digital cd
        INNER JOIN visitante v ON v.id_visitante = cd.id_visitante
        LEFT JOIN hito h ON h.id_hito = cd.id_hito
        LEFT JOIN experiencia_turistica et
          ON et.id_experiencia_turistica = cd.id_experiencia_turistica
        LEFT JOIN guia gval ON gval.id_perfil = cd.id_perfil_valida
        LEFT JOIN comercio cval ON cval.id_perfil = cd.id_perfil_valida
        WHERE cd.id_credencial_digital = $1
        LIMIT 1
      `,
      [id],
    );

    if (filas.length === 0) {
      throw new NotFoundException('No se encontró la credencial digital especificada.');
    }

    return this.mapearCredencial(filas[0]);
  }

  private async resolverIdPerfilValidador(usuario: UsuarioSesion): Promise<number> {
    const tabla = usuario.rol === Rol.GUIA ? 'guia' : 'comercio';
    const columnaPk = usuario.rol === Rol.GUIA ? 'id_guia' : 'id_comercio';

    const filas = await this.dataSource.query<{ id_perfil: string | number }[]>(
      `SELECT id_perfil FROM ${tabla} WHERE ${columnaPk} = $1 LIMIT 1`,
      [usuario.id],
    );

    if (filas.length === 0) {
      throw new ForbiddenException(
        'No se encontró el perfil autorizado asociado al guía o comercio en sesión.',
      );
    }

    return Number(filas[0].id_perfil);
  }

  private async obtenerHorariosDeHito(idHito: number): Promise<HorarioDestinoResumen[]> {
    const filas = await this.dataSource.query<
      {
        dia_semana: string;
        hora_apertura: string;
        hora_cierre: string;
        dia_especial: boolean;
        fecha: Date | string | null;
      }[]
    >(
      `
        SELECT ho.dia_semana,
               TO_CHAR(ho.hora_apertura, 'HH24:MI') AS hora_apertura,
               TO_CHAR(ho.hora_cierre, 'HH24:MI') AS hora_cierre,
               cc.dia_especial,
               cc.fecha
        FROM cuenta_con cc
        INNER JOIN horario ho ON ho.id_horario = cc.id_horario
        WHERE cc.id_hito = $1
        ORDER BY cc.dia_especial DESC, ho.dia_semana ASC, ho.hora_apertura ASC
      `,
      [idHito],
    );

    return filas.map((f) => ({
      diaSemana: f.dia_semana,
      horaApertura: String(f.hora_apertura),
      horaCierre: String(f.hora_cierre),
      diaEspecial: Boolean(f.dia_especial),
      fecha: f.fecha ? new Date(f.fecha).toISOString().slice(0, 10) : null,
    }));
  }

  private async obtenerPromocionesRelacionadas(
    idHito: number | null,
    idRuta: number | null,
  ): Promise<PromocionVigenteItem[]> {
    if (idHito === null && idRuta === null) {
      return [];
    }

    const filtroSql =
      idRuta !== null
        ? `et.id_ruta_turistica = $1`
        : `EXISTS (SELECT 1 FROM incluye inc WHERE inc.id_experiencia_turistica = et.id_experiencia_turistica AND inc.id_hito = $1)`;
    const param = idRuta !== null ? idRuta : idHito;

    const filas = await this.dataSource.query<
      {
        id_experiencia_turistica: string | number;
        titulo: string;
        porcentaje_descuento: string | number;
        precio_total: string | number;
        codigo_promocional: string | null;
        fecha_vencimiento: Date | string;
        razon_social: string;
      }[]
    >(
      `
        SELECT et.id_experiencia_turistica,
               et.titulo,
               et.porcentaje_descuento,
               et.precio_total,
               et.codigo_promocional,
               et.fecha_vencimiento,
               c.razon_social
        FROM experiencia_turistica et
        INNER JOIN comercio c ON c.id_comercio = et.id_comercio
        WHERE CAST(et.fecha_vencimiento AS DATE) >= CURRENT_DATE
          AND ${filtroSql}
        ORDER BY et.porcentaje_descuento DESC, et.fecha_vencimiento ASC
        LIMIT 5
      `,
      [param],
    );

    return filas.map((f) => ({
      idExperiencia: Number(f.id_experiencia_turistica),
      titulo: f.titulo,
      porcentajeDescuento: Number(f.porcentaje_descuento),
      precioTotal: Number(f.precio_total),
      codigoPromocional: f.codigo_promocional ?? null,
      fechaVencimiento: new Date(f.fecha_vencimiento).toISOString(),
      comercioRazonSocial: f.razon_social,
    }));
  }

  private mapearCredencial(f: FilaCredencial): CredencialItem {
    return {
      id: Number(f.id_credencial_digital),
      codigoCredencial: f.codigo_credencial,
      fechaCredencial: new Date(f.fecha_credencial).toISOString(),
      horaCredencial: String(f.hora_credencial),
      montoAbonado: Number(f.monto_abonado),
      cantidadBeneficiarios: Number(f.cantidad_beneficiarios),
      estadoPase: f.estado_pase,
      idVisitante: Number(f.id_visitante),
      nombreVisitante: f.nombre_visitante,
      cedulaVisitante: f.cedula_pasaporte,
      tipoDestino: f.id_hito !== null ? 'hito' : 'experiencia',
      idHito: f.id_hito !== null ? Number(f.id_hito) : null,
      nombreHito: f.nombre_hito ?? null,
      idExperienciaTuristica:
        f.id_experiencia_turistica !== null ? Number(f.id_experiencia_turistica) : null,
      tituloExperiencia: f.titulo_experiencia ?? null,
      codigoPromocional: f.codigo_promocional ?? null,
      idPerfilValida: f.id_perfil_valida !== null ? Number(f.id_perfil_valida) : null,
      validadorNombre: f.validador_nombre ?? null,
      fechaHoraCanje: f.fecha_hora_canje ? new Date(f.fecha_hora_canje).toISOString() : null,
    };
  }
}
