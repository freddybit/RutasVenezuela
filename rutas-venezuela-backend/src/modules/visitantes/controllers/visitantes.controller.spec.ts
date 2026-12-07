import 'reflect-metadata';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { ActualizarMiPerfilDto, CrearVisitanteDto } from '../dto/visitante.dto.js';
import type { VisitantesService } from '../services/visitantes.service.js';
import { VisitantesController } from './visitantes.controller.js';

describe('VisitantesController', () => {
  const visitantesServiceMock = {
    registrarPublico: vi.fn(),
    obtenerMiPerfil: vi.fn(),
    actualizarMiPerfil: vi.fn(),
    listarVisitantes: vi.fn(),
    obtenerVisitante: vi.fn(),
    crearVisitanteAdmin: vi.fn(),
    cambiarEstadoVisitante: vi.fn(),
    actualizarVisitanteAdmin: vi.fn(),
  } as unknown as VisitantesService;

  let controller: VisitantesController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new VisitantesController(visitantesServiceMock);
  });

  it('debe configurar roles correctamente por endpoint y dejar /registro público', () => {
    const rolesDe = (metodo: keyof VisitantesController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(VisitantesController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('registrarPublico')).toBeUndefined();
    expect(rolesDe('obtenerMiPerfil')).toEqual([Rol.VISITANTE]);
    expect(rolesDe('actualizarMiPerfil')).toEqual([Rol.VISITANTE]);
    expect(rolesDe('listar')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);
    expect(rolesDe('obtener')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);
    expect(rolesDe('crear')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('cambiarEstado')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('actualizar')).toEqual([Rol.ADMINISTRADOR]);
  });

  it('debe validar CrearVisitanteDto y rechazar cedulaPasaporte en ActualizarMiPerfilDto', async () => {
    const valido = plainToInstance(CrearVisitanteDto, {
      cedulaPasaporte: 'V-20111222',
      nombres: 'María',
      apellidos: 'Rojas',
      paisOrigen: 'Venezuela',
      idiomaNativo: 'Español',
      telefonoEmergencia: '+58-414-0000000',
      grupoSanguineo: 'O+',
      contrasena: 'clave',
    });
    expect(await validate(valido)).toHaveLength(0);

    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });

    await expect(
      pipe.transform(
        { cedulaPasaporte: 'V-999', paisOrigen: 'Colombia' },
        { type: 'body', metatype: ActualizarMiPerfilDto },
      ),
    ).rejects.toThrow();
  });

  it('debe lanzar 401 si falta sesión al invocar mi-perfil y delegar cuando existe', async () => {
    expect(() => controller.obtenerMiPerfil({} as RequestConUsuario)).toThrow(
      UnauthorizedException,
    );

    await controller.obtenerMiPerfil({
      usuario: { id: 3, rol: Rol.VISITANTE },
    } as RequestConUsuario);
    expect(visitantesServiceMock.obtenerMiPerfil).toHaveBeenCalledWith(3);
  });
});
