import { SetMetadata } from '@nestjs/common';
import { Rol } from '../enums/rol.enum.js';

export const ROLES_KEY = 'roles';

/** Declara los roles autorizados para ejecutar un controlador o endpoint protegido. */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);
