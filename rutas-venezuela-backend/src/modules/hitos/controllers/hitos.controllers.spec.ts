import 'reflect-metadata';
import { HttpStatus, UnauthorizedException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { ConsultarHitosDto, CrearHitoDto } from '../dto/hito.dto.js';
import { ConsultarUbicacionesDto } from '../dto/ubicacion.dto.js';
import type { HitosService } from '../services/hitos.service.js';
import type { UbicacionesService } from '../services/ubicaciones.service.js';
import { HitosController } from './hitos.controller.js';
import { UbicacionesController } from './ubicaciones.controller.js';

describe('HitosController y UbicacionesController', () => {
  const hitosServiceMock = {
    listarCategorias: vi.fn(),
    verificarNombre: vi.fn(),
    buscarMismaCoordenada: vi.fn(),
    listarHitos: vi.fn(),
    obtenerHito: vi.fn(),
    crearHito: vi.fn(),
    cambiarEstado: vi.fn(),
    actualizarHito: vi.fn(),
    eliminarHitoLogico: vi.fn(),
  } as unknown as HitosService;

  const ubicacionesServiceMock = {
    listarUbicaciones: vi.fn(),
    obtenerUbicacion: vi.fn(),
    obtenerOCrear: vi.fn(),
    actualizarUbicacion: vi.fn(),
    eliminarUbicacion: vi.fn(),
  } as unknown as UbicacionesService;

  let hitosController: HitosController;
  let ubicacionesController: UbicacionesController;

  beforeEach(() => {
    vi.clearAllMocks();
    hitosController = new HitosController(hitosServiceMock);
    ubicacionesController = new UbicacionesController(ubicacionesServiceMock);
  });

  it('debe configurar correctamente los @Roles de HitosController y UbicacionesController', () => {
    const rolesHitos = (metodo: keyof HitosController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(HitosController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesHitos('listar')).toHaveLength(5);
    expect(rolesHitos('obtener')).toHaveLength(5);
    expect(rolesHitos('verificarNombre')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesHitos('crear')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesHitos('actualizar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesHitos('eliminar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesHitos('cambiarEstado')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);

    const rolesUbic = (metodo: keyof UbicacionesController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(UbicacionesController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesUbic('listar')).toHaveLength(5);
    expect(rolesUbic('obtenerOCrear')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesUbic('actualizar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesUbic('eliminar')).toEqual([Rol.ADMINISTRADOR]);
  });

  it('debe transformar correctamente los query booleans sin convertir "false" en true', async () => {
    const dtoHitos = plainToInstance(ConsultarHitosDto, {
      libreAcceso: 'false',
      categoria: ' Histórico ',
    });
    expect(dtoHitos.libreAcceso).toBe(false);
    expect(dtoHitos.categoria).toBe('histórico');
    expect(await validate(dtoHitos)).toHaveLength(0);

    const dtoUbic = plainToInstance(ConsultarUbicacionesDto, { soloSinUso: 'true' });
    expect(dtoUbic.soloSinUso).toBe(true);
    expect(await validate(dtoUbic)).toHaveLength(0);
  });

  it('debe validar CrearHitoDto y exigir categoría mínima [RR-06]', async () => {
    const invalido = plainToInstance(CrearHitoDto, {
      idParroquia: 1,
      nombre: 'Hito',
      libreAcceso: true,
      categorias: [],
      ubicacion: {
        latitud: 10.5,
        longitud: -66.9,
        elevacionSobreNivelMar: 900,
        alturaDentroEstructura: 0,
      },
    });
    expect((await validate(invalido)).length).toBeGreaterThan(0);
  });

  it('debe responder 200 o 201 en POST /api/ubicaciones/obtener-o-crear según creada', async () => {
    const statusMock = vi.fn();
    const resMock = { status: statusMock } as unknown as Response;

    vi.mocked(ubicacionesServiceMock.obtenerOCrear).mockResolvedValueOnce({
      ubicacion: {
        id: 1,
        latitud: 10,
        longitud: -66,
        elevacionSobreNivelMar: 900,
        alturaDentroEstructura: 0,
        usos: { hitos: 1, comercios: 0, paradas: 0, total: 1 },
      },
      creada: false,
    });
    await ubicacionesController.obtenerOCrear(
      { latitud: 10, longitud: -66, elevacionSobreNivelMar: 900, alturaDentroEstructura: 0 },
      resMock,
    );
    expect(statusMock).toHaveBeenCalledWith(HttpStatus.OK);

    vi.mocked(ubicacionesServiceMock.obtenerOCrear).mockResolvedValueOnce({
      ubicacion: {
        id: 61,
        latitud: 10,
        longitud: -66,
        elevacionSobreNivelMar: 900,
        alturaDentroEstructura: 5,
        usos: { hitos: 0, comercios: 0, paradas: 0, total: 0 },
      },
      creada: true,
    });
    await ubicacionesController.obtenerOCrear(
      { latitud: 10, longitud: -66, elevacionSobreNivelMar: 900, alturaDentroEstructura: 5 },
      resMock,
    );
    expect(statusMock).toHaveBeenCalledWith(HttpStatus.CREATED);
  });

  it('debe lanzar 401 si no hay usuario en la petición al invocar HitosController', () => {
    expect(() => hitosController.listar({ page: 1, limit: 10, order: 'ASC' }, {} as RequestConUsuario)).toThrow(
      UnauthorizedException,
    );
  });
});
