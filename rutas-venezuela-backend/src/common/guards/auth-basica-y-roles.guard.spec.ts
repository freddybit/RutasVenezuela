import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { Rol } from '../enums/rol.enum.js';
import { AuthBasicaGuard, type RequestConUsuario } from './auth-basica.guard.js';
import { RolesGuard } from './roles.guard.js';

function crearContextoMock(
  headers: Record<string, string | undefined>,
  usuario?: RequestConUsuario['usuario'],
) {
  const request: Partial<RequestConUsuario> = {
    headers,
    usuario,
  };
  const getRequest = vi.fn().mockReturnValue(request);
  const switchToHttp = vi.fn().mockReturnValue({ getRequest });
  const getHandler = vi.fn();
  const getClass = vi.fn();

  const context = {
    switchToHttp,
    getHandler,
    getClass,
  } as unknown as ExecutionContext;

  return { context, request };
}

describe('AuthBasicaGuard', () => {
  const guard = new AuthBasicaGuard();

  it('debe permitir acceso y poblar request.usuario cuando X-Usuario-Id y X-Rol son válidos', () => {
    const { context, request } = crearContextoMock({
      'x-usuario-id': '7',
      'x-rol': Rol.ENTE_PUBLICO,
    });

    expect(guard.canActivate(context)).toBe(true);
    expect(request.usuario).toEqual({ id: 7, rol: Rol.ENTE_PUBLICO });
  });

  it('debe lanzar UnauthorizedException si faltan headers de sesión', () => {
    const { context } = crearContextoMock({});
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('debe lanzar UnauthorizedException si X-Rol no es válido', () => {
    const { context } = crearContextoMock({
      'x-usuario-id': '1',
      'x-rol': 'superadmin',
    });
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });
});

describe('RolesGuard', () => {
  it('debe permitir acceso si la ruta no tiene @Roles definidos', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const { context } = crearContextoMock({});

    expect(guard.canActivate(context)).toBe(true);
  });

  it('debe permitir acceso si el rol del usuario está autorizado', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const { context } = crearContextoMock({}, { id: 1, rol: Rol.ADMINISTRADOR });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('debe lanzar ForbiddenException si el rol del usuario no está autorizado', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([Rol.ADMINISTRADOR]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const { context } = crearContextoMock({}, { id: 3, rol: Rol.VISITANTE });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
