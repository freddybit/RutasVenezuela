import 'reflect-metadata';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import {
  CrearIncidenciaDto,
  ProrrogarIncidenciaDto,
  VerificarIncidenciaDto,
} from '../dto/incidencia.dto.js';
import type { IncidenciasService } from '../services/incidencias.service.js';
import { IncidenciasController } from './incidencias.controller.js';

describe('IncidenciasController', () => {
  const incidenciasServiceMock = {
    obtenerCatalogos: vi.fn(),
    listar: vi.fn(),
    obtenerPorId: vi.fn(),
    crear: vi.fn(),
    actualizarPreliminar: vi.fn(),
    verificar: vi.fn(),
    prorrogar: vi.fn(),
    cerrar: vi.fn(),
  } as unknown as IncidenciasService;

  let controller: IncidenciasController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new IncidenciasController(incidenciasServiceMock);
  });

  it('debe configurar los roles por endpoint conforme a D-33 y no exponer DELETE', () => {
    const rolesDe = (metodo: keyof IncidenciasController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(IncidenciasController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('obtenerCatalogos')).toHaveLength(5);
    expect(rolesDe('listar')).toHaveLength(5);
    expect(rolesDe('obtenerPorId')).toHaveLength(5);

    expect(rolesDe('crear')).toEqual([Rol.VISITANTE, Rol.GUIA, Rol.ENTE_PUBLICO]);
    expect(rolesDe('actualizarPreliminar')).toEqual([Rol.VISITANTE, Rol.GUIA, Rol.ENTE_PUBLICO]);
    expect(rolesDe('verificar')).toEqual([Rol.ENTE_PUBLICO]);
    expect(rolesDe('prorrogar')).toEqual([Rol.ENTE_PUBLICO]);
    expect(rolesDe('cerrar')).toEqual([Rol.ENTE_PUBLICO]);

    expect((controller as unknown as Record<string, unknown>)['eliminar']).toBeUndefined();
  });

  it('debe validar DTOs de creación, verificación y prórroga', async () => {
    const crearValido = plainToInstance(CrearIncidenciaDto, {
      idHito: 1,
      nivelSeveridad: 'crítico',
      narrativaEvento: 'Desprendimiento de rocas cerca del acceso norte.',
    });
    expect(await validate(crearValido)).toHaveLength(0);

    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });

    await expect(
      pipe.transform(
        {
          idHito: 1,
          nivelSeveridad: 'extremo',
          narrativaEvento: 'Corto',
        },
        { type: 'body', metatype: CrearIncidenciaDto },
      ),
    ).rejects.toBeDefined();

    const verificarValido = plainToInstance(VerificarIncidenciaDto, {
      fechaResolucion: '2026-12-20',
      nivelSeveridad: 'medio',
    });
    expect(await validate(verificarValido)).toHaveLength(0);

    const prorrogarInvalido = plainToInstance(ProrrogarIncidenciaDto, {
      fechaProrroga: '2026-12-30',
      justificacionProrroga: 'abc',
    });
    expect((await validate(prorrogarInvalido)).length).toBeGreaterThan(0);
  });

  it('debe lanzar UnauthorizedException si falta usuario en la petición', () => {
    expect(() =>
      controller.listar({} as RequestConUsuario, { page: 1, limit: 10, order: 'DESC' }),
    ).toThrow(UnauthorizedException);
  });
});
