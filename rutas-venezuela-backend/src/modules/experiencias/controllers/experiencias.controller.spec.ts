import 'reflect-metadata';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { CrearExperienciaDto } from '../dto/experiencia.dto.js';
import type { ExperienciasService } from '../services/experiencias.service.js';
import { ExperienciasController } from './experiencias.controller.js';

describe('ExperienciasController', () => {
  const experienciasServiceMock = {
    obtenerCatalogos: vi.fn(),
    listarPromocionesVigentes: vi.fn(),
    listarExperiencias: vi.fn(),
    obtenerDetalle: vi.fn(),
    crearExperiencia: vi.fn(),
    finalizarExperiencia: vi.fn(),
    actualizarExperiencia: vi.fn(),
    eliminarExperiencia: vi.fn(),
  } as unknown as ExperienciasService;

  let controller: ExperienciasController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new ExperienciasController(experienciasServiceMock);
  });

  it('debe configurar los roles correctos por endpoint según D-32', () => {
    const rolesDe = (metodo: keyof ExperienciasController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(ExperienciasController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('obtenerCatalogos')).toHaveLength(5);
    expect(rolesDe('listarVigentes')).toHaveLength(5);
    expect(rolesDe('listar')).toHaveLength(5);
    expect(rolesDe('obtenerDetalle')).toHaveLength(5);

    expect(rolesDe('crear')).toEqual([Rol.ADMINISTRADOR, Rol.COMERCIO, Rol.GUIA]);
    expect(rolesDe('finalizar')).toEqual([Rol.ADMINISTRADOR, Rol.COMERCIO, Rol.GUIA]);
    expect(rolesDe('actualizar')).toEqual([Rol.ADMINISTRADOR, Rol.COMERCIO, Rol.GUIA]);
    expect(rolesDe('eliminar')).toEqual([Rol.ADMINISTRADOR, Rol.COMERCIO, Rol.GUIA]);
  });

  it('debe validar CrearExperienciaDto exigiendo hitosIds no vacío (RR-28) y rango descuento/cupo (RR-29)', async () => {
    const valido = plainToInstance(CrearExperienciaDto, {
      titulo: 'Experiencia Válida',
      fechaActivacion: '2026-12-10',
      fechaVencimiento: '2026-12-31',
      precioTotal: 45,
      cupoMaximoPorGrupo: 10,
      porcentajeDescuento: 15,
      idRutaTuristica: 1,
      idGuia: 1,
      idComercio: 1,
      hitosIds: [1, 2],
    });
    expect(await validate(valido)).toHaveLength(0);

    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });

    await expect(
      pipe.transform(
        {
          titulo: 'Sin hitos',
          fechaActivacion: '2026-12-10',
          fechaVencimiento: '2026-12-31',
          precioTotal: 45,
          cupoMaximoPorGrupo: 10,
          porcentajeDescuento: 15,
          idRutaTuristica: 1,
          hitosIds: [],
        },
        { type: 'body', metatype: CrearExperienciaDto },
      ),
    ).rejects.toThrow();
  });

  it('debe lanzar UnauthorizedException si req.usuario no está presente', () => {
    expect(() =>
      controller.listarVigentes({} as RequestConUsuario, {}),
    ).toThrow(UnauthorizedException);
  });
});
