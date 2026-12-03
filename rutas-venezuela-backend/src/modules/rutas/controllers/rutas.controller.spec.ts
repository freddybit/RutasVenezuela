import 'reflect-metadata';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { CrearRutaDto } from '../dto/ruta.dto.js';
import type { RutasService } from '../services/rutas.service.js';
import { RutasController } from './rutas.controller.js';

describe('RutasController', () => {
  const rutasServiceMock = {
    listarRutas: vi.fn(),
    obtenerCatalogos: vi.fn(),
    listarRutasPorHito: vi.fn(),
    obtenerRutaDetalle: vi.fn(),
    crearRuta: vi.fn(),
    cambiarEstadoRuta: vi.fn(),
    actualizarRuta: vi.fn(),
    agregarFavorita: vi.fn(),
    quitarFavorita: vi.fn(),
  } as unknown as RutasService;

  let controller: RutasController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new RutasController(rutasServiceMock);
  });

  it('debe configurar roles por endpoint respetando permisos de escritura y favoritas', () => {
    const rolesDe = (metodo: keyof RutasController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(RutasController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('crear')).toEqual([Rol.ADMINISTRADOR, Rol.VISITANTE]);
    expect(rolesDe('actualizar')).toEqual([Rol.ADMINISTRADOR, Rol.VISITANTE]);
    expect(rolesDe('cambiarEstado')).toEqual([Rol.ADMINISTRADOR, Rol.VISITANTE]);
    expect(rolesDe('agregarFavorita')).toEqual([Rol.VISITANTE]);
    expect(rolesDe('quitarFavorita')).toEqual([Rol.VISITANTE]);
  });

  it('debe validar regla [RR-15] (>= 2 hitos y >= 1 vía) en CrearRutaDto', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    await expect(
      pipe.transform(
        {
          idMunicipio: 12,
          nombreRecorrido: 'Ruta Incompleta',
          duracion: 2,
          nivelDificultad: 'baja',
          idsHitos: [1],
          idsVias: [1],
        },
        { type: 'body', metatype: CrearRutaDto },
      ),
    ).rejects.toThrow();

    const valido = plainToInstance(CrearRutaDto, {
      idMunicipio: 12,
      nombreRecorrido: 'Ruta Válida',
      duracion: 2.5,
      nivelDificultad: 'media',
      idsHitos: [1, 2],
      idsVias: [3],
    });
    expect(await validate(valido)).toHaveLength(0);
  });

  it('debe requerir usuario en request y delegar al servicio', async () => {
    expect(() => controller.listar({}, {} as RequestConUsuario)).toThrow(UnauthorizedException);

    await controller.agregarFavorita(4, {
      usuario: { id: 2, rol: Rol.VISITANTE },
    } as RequestConUsuario);
    expect(rutasServiceMock.agregarFavorita).toHaveBeenCalledWith(4, {
      id: 2,
      rol: Rol.VISITANTE,
    });
  });
});
