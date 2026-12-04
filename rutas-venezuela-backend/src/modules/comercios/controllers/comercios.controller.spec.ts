import 'reflect-metadata';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import {
  ActualizarComercioDto,
  ActualizarMiComercioDto,
  CrearComercioDto,
} from '../dto/comercio.dto.js';
import type { ComerciosService } from '../services/comercios.service.js';
import { ComerciosController } from './comercios.controller.js';

describe('ComerciosController', () => {
  const comerciosServiceMock = {
    obtenerMiComercio: vi.fn(),
    actualizarMiComercio: vi.fn(),
    sincronizarHorarios: vi.fn(),
    obtenerCatalogos: vi.fn(),
    listarComercios: vi.fn(),
    obtenerComercio: vi.fn(),
    crearComercio: vi.fn(),
    actualizarComercio: vi.fn(),
    eliminarComercio: vi.fn(),
  } as unknown as ComerciosService;

  let controller: ComerciosController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new ComerciosController(comerciosServiceMock);
  });

  it('debe configurar roles según D-31 y proteger escritura para administrador y mi-comercio', () => {
    const rolesDe = (metodo: keyof ComerciosController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(ComerciosController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('obtenerMiComercio')).toEqual([Rol.COMERCIO]);
    expect(rolesDe('actualizarMiComercio')).toEqual([Rol.COMERCIO]);
    expect(rolesDe('sincronizarMisHorarios')).toEqual([Rol.COMERCIO]);
    expect(rolesDe('listar')).toHaveLength(5);
    expect(rolesDe('obtener')).toHaveLength(5);
    expect(rolesDe('crear')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('actualizar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('eliminar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('sincronizarHorarios')).toEqual([Rol.ADMINISTRADOR]);
  });

  it('debe validar CrearComercioDto y rechazar rif en ActualizarComercioDto / ActualizarMiComercioDto', async () => {
    const valido = plainToInstance(CrearComercioDto, {
      rif: 'J-40101371-1',
      razonSocial: 'Restaurant El Techo C.A.',
      categoriaComercial: 'restaurante',
      aforo: 80,
      permisoSanitario: 'PS-2026-0001',
      cuentaBancaria: '01020001000000007919',
      contrasena: 'clave',
      ubicacion: {
        latitud: 10.5062,
        longitud: -66.9145,
        elevacionSobreNivelMar: 925.5,
        alturaDentroEstructura: 0,
      },
    });
    expect(await validate(valido)).toHaveLength(0);

    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });

    await expect(
      pipe.transform(
        { rif: 'J-99999999-9', razonSocial: 'Otro' },
        { type: 'body', metatype: ActualizarComercioDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { rif: 'J-99999999-9', aforo: 50 },
        { type: 'body', metatype: ActualizarMiComercioDto },
      ),
    ).rejects.toThrow();
  });

  it('debe delegar obtenerMiComercio usando req.usuario.id y lanzar 401 sin sesión', async () => {
    expect(() => controller.obtenerMiComercio({} as RequestConUsuario)).toThrow(
      UnauthorizedException,
    );

    const req = { usuario: { id: 4, rol: Rol.COMERCIO } } as RequestConUsuario;
    await controller.obtenerMiComercio(req);
    expect(comerciosServiceMock.obtenerMiComercio).toHaveBeenCalledWith(4);
  });
});
