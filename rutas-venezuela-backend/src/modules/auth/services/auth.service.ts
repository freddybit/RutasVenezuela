import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { LoginDto } from '../dto/login.dto.js';
import type { UsuarioAutenticado } from '../models/usuario-autenticado.model.js';

interface FilaActor {
  id: string | number;
  id_perfil: string | number;
  contrasena?: string;
  nombres?: string;
  apellidos?: string;
  cedula_pasaporte?: string;
  estado_cuenta?: string;
  rtn?: string;
  acreditacion?: string;
  rif?: string;
  razon_social?: string;
  denominacion?: string;
  funcionario_enlace?: string;
  nombre?: string;
  apellido?: string;
}

const ERROR_CREDENCIALES = 'Credenciales inválidas. Verifica tus datos e inténtalo de nuevo.';
const ERROR_VISITANTE_INACTIVO = 'Tu cuenta de visitante se encuentra inactiva.';
const ERROR_SESION_NO_ENCONTRADA = 'No se encontró una sesión válida para el usuario indicado.';

/**
 * Servicio de autenticación básica contra PostgreSQL (D-21, D-22).
 * Valida credenciales en texto plano sobre `perfil` y consulta la identidad de cada actor.
 */
@Injectable()
export class AuthService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async login(dto: LoginDto): Promise<UsuarioAutenticado> {
    const identificador = dto.identificador.trim();
    if (!identificador) {
      throw new UnauthorizedException(ERROR_CREDENCIALES);
    }

    const { sql, params } = this.construirConsultaLogin(dto.rol, identificador, dto.codigoLicencia);
    const filas = await this.dataSource.query<FilaActor[]>(sql, params);

    if (filas.length === 0) {
      throw new UnauthorizedException(ERROR_CREDENCIALES);
    }

    const fila = filas[0];
    // La contraseña en `perfil` se almacena en texto plano y no debe aplicarse trim.
    if (fila.contrasena !== dto.contrasena) {
      throw new UnauthorizedException(ERROR_CREDENCIALES);
    }

    return this.validarYMapearActor(dto.rol, fila);
  }

  async obtenerPerfilSesion(id: number, rol: Rol): Promise<UsuarioAutenticado> {
    const sql = this.construirConsultaPorId(rol);
    const filas = await this.dataSource.query<FilaActor[]>(sql, [id]);

    if (filas.length === 0) {
      throw new UnauthorizedException(ERROR_SESION_NO_ENCONTRADA);
    }

    return this.validarYMapearActor(rol, filas[0]);
  }

  private construirConsultaLogin(
    rol: Rol,
    identificador: string,
    codigoLicenciaRaw?: string,
  ): { sql: string; params: unknown[] } {
    switch (rol) {
      case Rol.VISITANTE:
        return {
          sql: `
            SELECT v.id_visitante AS id, v.id_perfil, v.nombres, v.apellidos,
                   v.cedula_pasaporte, v.estado_cuenta, p.contrasena
            FROM visitante v
            INNER JOIN perfil p ON p.id_perfil = v.id_perfil
            WHERE v.cedula_pasaporte = $1
            LIMIT 1
          `,
          params: [identificador],
        };
      case Rol.GUIA: {
        const codigoLicencia = (codigoLicenciaRaw ?? '').trim();
        if (!codigoLicencia) {
          throw new BadRequestException('El código de licencia es obligatorio para el rol guía.');
        }
        return {
          sql: `
            SELECT g.id_guia AS id, g.id_perfil, g.rtn, g.codigo_licencia,
                   g.acreditacion, p.contrasena
            FROM guia g
            INNER JOIN perfil p ON p.id_perfil = g.id_perfil
            WHERE g.rtn = $1 AND g.codigo_licencia = $2
            LIMIT 1
          `,
          params: [identificador, codigoLicencia],
        };
      }
      case Rol.COMERCIO:
        return {
          sql: `
            SELECT c.id_comercio AS id, c.id_perfil, c.rif, c.razon_social, p.contrasena
            FROM comercio c
            INNER JOIN perfil p ON p.id_perfil = c.id_perfil
            WHERE c.rif = $1
            LIMIT 1
          `,
          params: [identificador],
        };
      case Rol.ENTE_PUBLICO:
        return {
          sql: `
            SELECT e.id_ente_publico AS id, e.id_perfil, e.rif, e.denominacion,
                   e.funcionario_enlace, p.contrasena
            FROM ente_publico e
            INNER JOIN perfil p ON p.id_perfil = e.id_perfil
            WHERE e.rif = $1
            LIMIT 1
          `,
          params: [identificador],
        };
      case Rol.ADMINISTRADOR:
        return {
          sql: `
            SELECT a.id_administrador AS id, a.id_perfil, a.cedula_pasaporte,
                   a.nombre, a.apellido, p.contrasena
            FROM administrador a
            INNER JOIN perfil p ON p.id_perfil = a.id_perfil
            WHERE a.cedula_pasaporte = $1
            LIMIT 1
          `,
          params: [identificador],
        };
    }
  }

  private construirConsultaPorId(rol: Rol): string {
    switch (rol) {
      case Rol.VISITANTE:
        return `
          SELECT v.id_visitante AS id, v.id_perfil, v.nombres, v.apellidos,
                 v.cedula_pasaporte, v.estado_cuenta
          FROM visitante v
          WHERE v.id_visitante = $1
          LIMIT 1
        `;
      case Rol.GUIA:
        return `
          SELECT g.id_guia AS id, g.id_perfil, g.rtn, g.acreditacion
          FROM guia g
          WHERE g.id_guia = $1
          LIMIT 1
        `;
      case Rol.COMERCIO:
        return `
          SELECT c.id_comercio AS id, c.id_perfil, c.rif, c.razon_social
          FROM comercio c
          WHERE c.id_comercio = $1
          LIMIT 1
        `;
      case Rol.ENTE_PUBLICO:
        return `
          SELECT e.id_ente_publico AS id, e.id_perfil, e.denominacion, e.funcionario_enlace
          FROM ente_publico e
          WHERE e.id_ente_publico = $1
          LIMIT 1
        `;
      case Rol.ADMINISTRADOR:
        return `
          SELECT a.id_administrador AS id, a.id_perfil, a.cedula_pasaporte,
                 a.nombre, a.apellido
          FROM administrador a
          WHERE a.id_administrador = $1
          LIMIT 1
        `;
    }
  }

  private validarYMapearActor(rol: Rol, fila: FilaActor): UsuarioAutenticado {
    if (rol === Rol.VISITANTE && fila.estado_cuenta !== 'activo') {
      throw new ForbiddenException(ERROR_VISITANTE_INACTIVO);
    }

    const id = Number(fila.id);
    const idPerfil = Number(fila.id_perfil);

    switch (rol) {
      case Rol.VISITANTE:
        return {
          id,
          idPerfil,
          rol,
          nombre: `${fila.nombres ?? ''} ${fila.apellidos ?? ''}`.trim(),
          subtitulo: fila.cedula_pasaporte ?? '',
        };
      case Rol.GUIA:
        return {
          id,
          idPerfil,
          rol,
          nombre: `Guía ${fila.rtn ?? ''}`.trim(),
          subtitulo: fila.acreditacion ?? '',
        };
      case Rol.COMERCIO:
        return {
          id,
          idPerfil,
          rol,
          nombre: fila.razon_social ?? '',
          subtitulo: fila.rif ?? '',
        };
      case Rol.ENTE_PUBLICO:
        return {
          id,
          idPerfil,
          rol,
          nombre: fila.funcionario_enlace ?? '',
          subtitulo: fila.denominacion ?? '',
        };
      case Rol.ADMINISTRADOR:
        return {
          id,
          idPerfil,
          rol,
          nombre: `${fila.nombre ?? ''} ${fila.apellido ?? ''}`.trim(),
          subtitulo: fila.cedula_pasaporte ?? '',
        };
    }
  }
}
