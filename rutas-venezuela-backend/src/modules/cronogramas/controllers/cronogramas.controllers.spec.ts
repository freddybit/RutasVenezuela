import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { CrearActividadDto } from '../dto/actividad.dto.js';
import { CrearCronogramaDto } from '../dto/cronograma.dto.js';
import type { ActividadesService } from '../services/actividades.service.js';
import type { CronogramasService } from '../services/cronogramas.service.js';
import type { VigenciaCronogramasService } from '../services/vigencia-cronogramas.service.js';
import { ActividadesController } from './actividades.controller.js';
import { CronogramasController } from './cronogramas.controller.js';
import { HitoCronogramasController } from './hito-cronogramas.controller.js';

describe('Controladores y DTOs de CronogramasModule', () => {
  const cronogramasServiceMock = {
    listarPorHito: vi.fn(),
    crear: vi.fn(),
    obtenerPorId: vi.fn(),
    actualizar: vi.fn(),
    eliminar: vi.fn(),
  } as unknown as CronogramasService;

  const actividadesServiceMock = {
    listarPorHito: vi.fn(),
    listarTipos: vi.fn(),
    obtenerPorId: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    cancelar: vi.fn(),
    eliminar: vi.fn(),
  } as unknown as ActividadesService;

  const vigenciaServiceMock = {
    ejecutarFinalizacionVencidos: vi.fn(),
  } as unknown as VigenciaCronogramasService;

  let hitoCronogramasController: HitoCronogramasController;
  let cronogramasController: CronogramasController;
  let actividadesController: ActividadesController;

  beforeEach(() => {
    vi.clearAllMocks();
    hitoCronogramasController = new HitoCronogramasController(
      cronogramasServiceMock,
      actividadesServiceMock,
    );
    cronogramasController = new CronogramasController(
      cronogramasServiceMock,
      actividadesServiceMock,
      vigenciaServiceMock,
    );
    actividadesController = new ActividadesController(actividadesServiceMock);
  });

  it('debe configurar correctamente @Roles en los 3 controladores', () => {
    const rolesHito = (metodo: keyof HitoCronogramasController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(HitoCronogramasController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesHito('listarCronogramas')).toHaveLength(5);
    expect(rolesHito('listarActividades')).toHaveLength(5);
    expect(rolesHito('crearCronograma')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);

    const rolesCron = (metodo: keyof CronogramasController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(CronogramasController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesCron('finalizarVencidos')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesCron('obtener')).toHaveLength(5);
    expect(rolesCron('actualizar')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);
    expect(rolesCron('eliminar')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);
    expect(rolesCron('crearActividad')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);

    const rolesAct = (metodo: keyof ActividadesController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(ActividadesController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesAct('listarTipos')).toHaveLength(5);
    expect(rolesAct('obtener')).toHaveLength(5);
    expect(rolesAct('actualizar')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);
    expect(rolesAct('cancelar')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);
    expect(rolesAct('eliminar')).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);
  });

  it('debe preservar null en cupoMaximo y costoEntrada sin convertir null en 0', async () => {
    const dto = plainToInstance(CrearActividadDto, {
      nombre: 'Exposición',
      tipo: 'exposición',
      fecha: '2026-12-16',
      horaInicio: '10:00',
      horaFin: '17:00',
      cupoMaximo: null,
      costoEntrada: '',
    });

    expect(dto.cupoMaximo).toBeNull();
    expect(dto.costoEntrada).toBeNull();
    expect(await validate(dto)).toHaveLength(0);
  });

  it('debe exigir al menos una actividad en CrearCronogramaDto (RR-08)', async () => {
    const dto = plainToInstance(CrearCronogramaDto, {
      nombre: 'Vacío',
      fechaInicio: '2026-12-01',
      fechaFin: '2026-12-31',
      actividades: [],
    });

    const errores = await validate(dto);
    expect(errores.length).toBeGreaterThan(0);
  });

  it('debe lanzar 401 si req.usuario falta en los controladores', () => {
    expect(() =>
      hitoCronogramasController.listarCronogramas(
        2,
        { page: 1, limit: 10, order: 'ASC' },
        {} as RequestConUsuario,
      ),
    ).toThrow(UnauthorizedException);
    expect(() => cronogramasController.obtener(3, {} as RequestConUsuario)).toThrow(
      UnauthorizedException,
    );
    expect(() => actividadesController.obtener(6, {} as RequestConUsuario)).toThrow(
      UnauthorizedException,
    );
  });
});
