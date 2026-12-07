import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { Rol, type UsuarioSesion } from '../enums/rol.enum.js';

export interface RequestConUsuario extends Request {
  usuario?: UsuarioSesion;
}

const ROLES_VALIDOS = new Set<string>(Object.values(Rol));

/**
 * Guard de autenticación básica para demo (D-21).
 * Lee los headers `X-Usuario-Id` y `X-Rol` sin JWT ni encriptación.
 */
@Injectable()
export class AuthBasicaGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestConUsuario>();
    const rawId = request.headers['x-usuario-id'];
    const rawRol = request.headers['x-rol'];

    if (typeof rawId !== 'string' || typeof rawRol !== 'string') {
      throw new UnauthorizedException('Sesión requerida. Envíe los headers X-Usuario-Id y X-Rol.');
    }

    const idTrimmed = rawId.trim();
    const rolTrimmed = rawRol.trim();

    if (!/^\d+$/.test(idTrimmed) || Number(idTrimmed) <= 0) {
      throw new UnauthorizedException(
        'El header X-Usuario-Id debe ser un identificador numérico válido.',
      );
    }

    if (!ROLES_VALIDOS.has(rolTrimmed)) {
      throw new UnauthorizedException('El header X-Rol no corresponde a un rol válido.');
    }

    request.usuario = {
      id: Number(idTrimmed),
      rol: rolTrimmed as Rol,
    };

    return true;
  }
}
