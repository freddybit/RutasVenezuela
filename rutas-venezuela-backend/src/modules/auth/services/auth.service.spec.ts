import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const queryMock = vi.fn();
  const dataSourceMock = { query: queryMock } as unknown as DataSource;
  let service: AuthService;

  beforeEach(() => {
    queryMock.mockReset();
    service = new AuthService(dataSourceMock);
  });

  describe('login', () => {
    it('debe autenticar a un visitante activo y recortar espacios del identificador', async () => {
      queryMock.mockResolvedValueOnce([
        {
          id: '1',
          id_perfil: '1',
          nombres: 'Carlos Andrés',
          apellidos: 'Pérez Rojas',
          cedula_pasaporte: 'V-18456723',
          estado_cuenta: 'activo',
          contrasena: 'carlos.pérez2026',
        },
      ]);

      const resultado = await service.login({
        rol: Rol.VISITANTE,
        identificador: '  V-18456723  ',
        contrasena: 'carlos.pérez2026',
      });

      expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('FROM visitante v'), [
        'V-18456723',
      ]);
      expect(resultado).toEqual({
        id: 1,
        idPerfil: 1,
        rol: Rol.VISITANTE,
        nombre: 'Carlos Andrés Pérez Rojas',
        subtitulo: 'V-18456723',
      });
    });

    it('debe autenticar a un guía validando RTN y código de licencia', async () => {
      queryMock.mockResolvedValueOnce([
        {
          id: '1',
          id_perfil: '21',
          rtn: 'RTN-10037',
          codigo_licencia: 'LIC-GT-2017-001',
          acreditacion: 'Guía de turismo nacional - INATUR',
          contrasena: 'guia01.caracas',
        },
      ]);

      const resultado = await service.login({
        rol: Rol.GUIA,
        identificador: ' RTN-10037 ',
        codigoLicencia: ' LIC-GT-2017-001 ',
        contrasena: 'guia01.caracas',
      });

      expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('FROM guia g'), [
        'RTN-10037',
        'LIC-GT-2017-001',
      ]);
      expect(resultado).toEqual({
        id: 1,
        idPerfil: 21,
        rol: Rol.GUIA,
        nombre: 'Guía RTN-10037',
        subtitulo: 'Guía de turismo nacional - INATUR',
      });
    });

    it('debe autenticar a un comercio aliado por RIF', async () => {
      queryMock.mockResolvedValueOnce([
        {
          id: '1',
          id_perfil: '41',
          rif: 'J-40101371-1',
          razon_social: 'Restaurant El Techo de la Plaza C.A.',
          contrasena: 'comercio01.caracas',
        },
      ]);

      const resultado = await service.login({
        rol: Rol.COMERCIO,
        identificador: 'J-40101371-1',
        contrasena: 'comercio01.caracas',
      });

      expect(resultado).toEqual({
        id: 1,
        idPerfil: 41,
        rol: Rol.COMERCIO,
        nombre: 'Restaurant El Techo de la Plaza C.A.',
        subtitulo: 'J-40101371-1',
      });
    });

    it('debe autenticar a un ente público por RIF institucional', async () => {
      queryMock.mockResolvedValueOnce([
        {
          id: '1',
          id_perfil: '61',
          rif: 'G-20004111-3',
          denominacion: 'Ministerio del Poder Popular para el Turismo',
          funcionario_enlace: 'Ana Beatriz Lozada',
          contrasena: 'ente01.institucional',
        },
      ]);

      const resultado = await service.login({
        rol: Rol.ENTE_PUBLICO,
        identificador: 'G-20004111-3',
        contrasena: 'ente01.institucional',
      });

      expect(resultado).toEqual({
        id: 1,
        idPerfil: 61,
        rol: Rol.ENTE_PUBLICO,
        nombre: 'Ana Beatriz Lozada',
        subtitulo: 'Ministerio del Poder Popular para el Turismo',
      });
    });

    it('debe autenticar a un administrador por cédula o pasaporte', async () => {
      queryMock.mockResolvedValueOnce([
        {
          id: '1',
          id_perfil: '81',
          cedula_pasaporte: 'V-10111222',
          nombre: 'Freddy',
          apellido: 'Fernández',
          contrasena: 'admin01.rutas',
        },
      ]);

      const resultado = await service.login({
        rol: Rol.ADMINISTRADOR,
        identificador: 'V-10111222',
        contrasena: 'admin01.rutas',
      });

      expect(resultado).toEqual({
        id: 1,
        idPerfil: 81,
        rol: Rol.ADMINISTRADOR,
        nombre: 'Freddy Fernández',
        subtitulo: 'V-10111222',
      });
    });

    it('debe lanzar UnauthorizedException si el usuario no existe', async () => {
      queryMock.mockResolvedValueOnce([]);

      await expect(
        service.login({
          rol: Rol.ADMINISTRADOR,
          identificador: 'V-00000000',
          contrasena: 'cualquiera',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('debe lanzar UnauthorizedException si la contraseña no coincide exactamente', async () => {
      queryMock.mockResolvedValueOnce([
        {
          id: '7',
          id_perfil: '7',
          nombres: 'Luis Alberto',
          apellidos: 'Fernández Díaz',
          cedula_pasaporte: 'V-12876345',
          estado_cuenta: 'inactivo',
          contrasena: 'luis.fernández2026',
        },
      ]);

      await expect(
        service.login({
          rol: Rol.VISITANTE,
          identificador: 'V-12876345',
          contrasena: 'incorrecta',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('debe lanzar ForbiddenException si el visitante está inactivo y la contraseña coincide', async () => {
      queryMock.mockResolvedValueOnce([
        {
          id: '7',
          id_perfil: '7',
          nombres: 'Luis Alberto',
          apellidos: 'Fernández Díaz',
          cedula_pasaporte: 'V-12876345',
          estado_cuenta: 'inactivo',
          contrasena: 'luis.fernández2026',
        },
      ]);

      await expect(
        service.login({
          rol: Rol.VISITANTE,
          identificador: 'V-12876345',
          contrasena: 'luis.fernández2026',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar BadRequestException si un guía intenta autenticarse sin código de licencia', async () => {
      await expect(
        service.login({
          rol: Rol.GUIA,
          identificador: 'RTN-10037',
          codigoLicencia: '   ',
          contrasena: 'guia01.caracas',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('obtenerPerfilSesion', () => {
    it('debe devolver el perfil actualizado desde BD para un actor existente', async () => {
      queryMock.mockResolvedValueOnce([
        {
          id: '2',
          id_perfil: '82',
          cedula_pasaporte: 'V-10222333',
          nombre: 'Gabriel',
          apellido: 'Bracho',
        },
      ]);

      const resultado = await service.obtenerPerfilSesion(2, Rol.ADMINISTRADOR);

      expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('FROM administrador a'), [2]);
      expect(resultado).toEqual({
        id: 2,
        idPerfil: 82,
        rol: Rol.ADMINISTRADOR,
        nombre: 'Gabriel Bracho',
        subtitulo: 'V-10222333',
      });
    });

    it('debe lanzar UnauthorizedException si el actor no existe en BD', async () => {
      queryMock.mockResolvedValueOnce([]);

      await expect(service.obtenerPerfilSesion(999, Rol.COMERCIO)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('debe lanzar ForbiddenException si el visitante consultado está inactivo', async () => {
      queryMock.mockResolvedValueOnce([
        {
          id: '13',
          id_perfil: '13',
          nombres: 'Miguel Ángel',
          apellidos: 'Torres Blanco',
          cedula_pasaporte: 'V-19876123',
          estado_cuenta: 'inactivo',
        },
      ]);

      await expect(service.obtenerPerfilSesion(13, Rol.VISITANTE)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
