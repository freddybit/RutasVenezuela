import 'reflect-metadata';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { CrearInsigniaDto, CrearRangoDto } from '../dto/pasaporte.dto.js';
import type { PasaporteService } from '../services/pasaporte.service.js';
import { PasaporteController } from './pasaporte.controller.js';

describe('PasaporteController', () => {
  const pasaporteServiceMock = {
    obtenerPasaporteVisitante: vi.fn(),
    recalcularPasaporte: vi.fn(),
    listarSellos: vi.fn(),
    listarHitosSellables: vi.fn(),
    registrarSello: vi.fn(),
    invalidarSello: vi.fn(),
    listarRecorridos: vi.fn(),
    completarRecorrido: vi.fn(),
    listarRangos: vi.fn(),
    crearRango: vi.fn(),
    actualizarRango: vi.fn(),
    eliminarRango: vi.fn(),
    listarInsignias: vi.fn(),
    crearInsignia: vi.fn(),
    actualizarInsignia: vi.fn(),
    eliminarInsignia: vi.fn(),
    listarRutasCatalogo: vi.fn(),
  } as unknown as PasaporteService;

  let controller: PasaporteController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new PasaporteController(pasaporteServiceMock);
  });

  it('debe configurar permisos de roles por endpoint correctamente', () => {
    const rolesDe = (metodo: keyof PasaporteController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(PasaporteController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('obtenerMiPasaporte')).toEqual([Rol.VISITANTE]);
    expect(rolesDe('obtenerPasaporteVisitante')).toEqual([
      Rol.ADMINISTRADOR,
      Rol.ENTE_PUBLICO,
      Rol.VISITANTE,
    ]);
    expect(rolesDe('recalcularPasaporte')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('registrarSello')).toEqual([Rol.VISITANTE, Rol.ADMINISTRADOR]);
    expect(rolesDe('invalidarSello')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);
    expect(rolesDe('completarRecorrido')).toEqual([Rol.VISITANTE]);
    expect(rolesDe('crearRango')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('crearInsignia')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('listarRutasCatalogo')).toEqual([Rol.ADMINISTRADOR]);
  });

  it('debe normalizar tipoRegla sin tilde y validar CrearRangoDto', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const dtoInsignia = (await pipe.transform(
      {
        tituloInsignia: 'Explorador Histórico',
        descripcion: 'Visita 3 hitos',
        tipoRegla: 'categoria',
        categoriaRequerida: '  Histórico  ',
        cantidadSellos: '3',
      },
      { type: 'body', metatype: CrearInsigniaDto },
    )) as CrearInsigniaDto;

    expect(dtoInsignia.tipoRegla).toBe('categoría');
    expect(dtoInsignia.categoriaRequerida).toBe('histórico');
    expect(dtoInsignia.cantidadSellos).toBe(3);

    const rango = plainToInstance(CrearRangoDto, {
      nombreRango: 'Pionero',
      sellosMinimos: 15,
    });
    expect(await validate(rango)).toHaveLength(0);
  });

  it('debe requerir usuario en request para mi-pasaporte y delegar al servicio', async () => {
    expect(() => controller.obtenerMiPasaporte({} as RequestConUsuario)).toThrow(
      UnauthorizedException,
    );

    const req = { usuario: { id: 5, rol: Rol.VISITANTE } } as RequestConUsuario;
    await controller.obtenerMiPasaporte(req);
    expect(pasaporteServiceMock.obtenerPasaporteVisitante).toHaveBeenCalledWith(5, {
      id: 5,
      rol: Rol.VISITANTE,
    });
  });
});
