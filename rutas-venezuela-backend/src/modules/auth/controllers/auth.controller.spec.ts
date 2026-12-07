import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { LoginDto } from '../dto/login.dto.js';
import type { AuthService } from '../services/auth.service.js';
import { AuthController } from './auth.controller.js';

describe('AuthController', () => {
  const loginMock = vi.fn();
  const obtenerPerfilSesionMock = vi.fn();
  const authServiceMock = {
    login: loginMock,
    obtenerPerfilSesion: obtenerPerfilSesionMock,
  } as unknown as AuthService;

  let controller: AuthController;

  beforeEach(() => {
    loginMock.mockReset();
    obtenerPerfilSesionMock.mockReset();
    controller = new AuthController(authServiceMock);
  });

  it('debe delegar login al servicio y retornar la identidad autenticada', async () => {
    const esperado = {
      id: 1,
      idPerfil: 81,
      rol: Rol.ADMINISTRADOR,
      nombre: 'Freddy Fernández',
      subtitulo: 'V-10111222',
    };
    loginMock.mockResolvedValueOnce(esperado);

    const resultado = await controller.login({
      rol: Rol.ADMINISTRADOR,
      identificador: 'V-10111222',
      contrasena: 'admin01.rutas',
    });

    expect(loginMock).toHaveBeenCalledOnce();
    expect(resultado).toEqual(esperado);
  });

  it('debe delegar obtenerSesionActual al servicio usando request.usuario', async () => {
    const esperado = {
      id: 1,
      idPerfil: 1,
      rol: Rol.VISITANTE,
      nombre: 'Carlos Andrés Pérez Rojas',
      subtitulo: 'V-18456723',
    };
    obtenerPerfilSesionMock.mockResolvedValueOnce(esperado);

    const req = { usuario: { id: 1, rol: Rol.VISITANTE } } as RequestConUsuario;
    const resultado = await controller.obtenerSesionActual(req);

    expect(obtenerPerfilSesionMock).toHaveBeenCalledWith(1, Rol.VISITANTE);
    expect(resultado).toEqual(esperado);
  });

  it('debe lanzar UnauthorizedException en obtenerSesionActual si falta request.usuario', () => {
    const req = {} as RequestConUsuario;
    expect(() => controller.obtenerSesionActual(req)).toThrow(UnauthorizedException);
  });

  it('debe retornar mensaje de confirmación en logout', () => {
    expect(controller.logout()).toEqual({ mensaje: 'Sesión cerrada correctamente.' });
  });
});

describe('LoginDto (validación)', () => {
  it('debe aceptar credenciales válidas para visitante sin codigoLicencia', async () => {
    const dto = plainToInstance(LoginDto, {
      rol: Rol.VISITANTE,
      identificador: 'V-18456723',
      contrasena: 'carlos.pérez2026',
    });
    const errores = await validate(dto);
    expect(errores).toHaveLength(0);
  });

  it('debe exigir codigoLicencia cuando el rol es guia', async () => {
    const dto = plainToInstance(LoginDto, {
      rol: Rol.GUIA,
      identificador: 'RTN-10037',
      contrasena: 'guia01.caracas',
    });
    const errores = await validate(dto);
    expect(errores.some((e) => e.property === 'codigoLicencia')).toBe(true);
  });

  it('debe rechazar un rol inexistente o campos obligatorios vacíos', async () => {
    const dto = plainToInstance(LoginDto, {
      rol: 'superusuario',
      identificador: '',
      contrasena: '',
    });
    const errores = await validate(dto);
    const propiedades = errores.map((e) => e.property);
    expect(propiedades).toContain('rol');
    expect(propiedades).toContain('identificador');
    expect(propiedades).toContain('contrasena');
  });
});
