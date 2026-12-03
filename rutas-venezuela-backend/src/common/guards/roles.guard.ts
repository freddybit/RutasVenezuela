import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { Rol } from '../enums/rol.enum.js';
import type { RequestConUsuario } from './auth-basica.guard.js';

/**
 * Valida que el usuario autenticado posea alguno de los roles indicados con `@Roles(...)`.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const rolesRequeridos = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!rolesRequeridos || rolesRequeridos.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestConUsuario>();
    const rolActual = request.usuario?.rol;

    if (!rolActual || !rolesRequeridos.includes(rolActual)) {
      throw new ForbiddenException('No tiene permisos suficientes para realizar esta acción.');
    }

    return true;
  }
}
