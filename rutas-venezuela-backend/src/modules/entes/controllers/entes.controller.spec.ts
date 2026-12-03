import 'reflect-metadata';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { ActualizarEntePublicoDto, CrearEntePublicoDto } from '../dto/ente.dto.js';
import type { EntesService } from '../services/entes.service.js';
import { EntesController } from './entes.controller.js';

describe('EntesController', () => {
  const entesServiceMock = {
    obtenerMiEnte: vi.fn(),
    listarEntes: vi.fn(),
    obtenerEnte: vi.fn(),
    crearEnte: vi.fn(),
    actualizarEnte: vi.fn(),
    eliminarEnte: vi.fn(),
    listarCompetencias: vi.fn(),
    sincronizarCompetencias: vi.fn(),
    agregarCompetencia: vi.fn(),
    eliminarCompetencia: vi.fn(),
  } as unknown as EntesService;

  let controller: EntesController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new EntesController(entesServiceMock);
  });

  it('debe restringir mi-ente a Rol.ENTE_PUBLICO y el CRUD completo a Rol.ADMINISTRADOR', () => {
    const rolesDe = (metodo: keyof EntesController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(EntesController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('obtenerMiEnte')).toEqual([Rol.ENTE_PUBLICO]);
    expect(rolesDe('listar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('obtener')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('crear')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('actualizar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('eliminar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('sincronizarCompetencias')).toEqual([Rol.ADMINISTRADOR]);
  });

  it('debe validar CrearEntePublicoDto y rechazar rif en ActualizarEntePublicoDto con forbidNonWhitelisted', async () => {
    const valido = plainToInstance(CrearEntePublicoDto, {
      rif: 'G-20004111-3',
      denominacion: 'MPPT',
      nivelTerritorial: 'nacional',
      funcionarioEnlace: 'Ana Lozada',
      decretoAdscripcion: 'Decreto 4013',
      contrasena: 'ente01.institucional',
    });
    expect(await validate(valido)).toHaveLength(0);

    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });
    await expect(
      pipe.transform(
        { rif: 'G-99999999-9', denominacion: 'Cambio' },
        { type: 'body', metatype: ActualizarEntePublicoDto },
      ),
    ).rejects.toThrow();
  });

  it('debe delegar obtenerMiEnte usando request.usuario.id y lanzar 401 si falta sesión', async () => {
    expect(() => controller.obtenerMiEnte({} as RequestConUsuario)).toThrow(UnauthorizedException);

    const req = { usuario: { id: 1, rol: Rol.ENTE_PUBLICO } } as RequestConUsuario;
    await controller.obtenerMiEnte(req);
    expect(entesServiceMock.obtenerMiEnte).toHaveBeenCalledWith(1);
  });
});
