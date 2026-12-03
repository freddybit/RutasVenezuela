import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import { CrearEstadoDto } from '../dto/estado.dto.js';
import { CrearHorarioDto } from '../dto/horario.dto.js';
import type { HorariosService } from '../services/horarios.service.js';
import type { TerritorioService } from '../services/territorio.service.js';
import { EstadosController } from './estados.controller.js';
import { HorariosController } from './horarios.controller.js';
import { MunicipiosController } from './municipios.controller.js';
import { ParroquiasController } from './parroquias.controller.js';

describe('Controladores de TerritorioModule', () => {
  const territorioServiceMock = {
    listarEstados: vi.fn(),
    listarMunicipiosPorEstado: vi.fn(),
    obtenerEstado: vi.fn(),
    crearEstado: vi.fn(),
    actualizarEstado: vi.fn(),
    eliminarEstado: vi.fn(),
    listarMunicipios: vi.fn(),
    listarParroquiasPorMunicipio: vi.fn(),
    obtenerMunicipio: vi.fn(),
    crearMunicipio: vi.fn(),
    actualizarMunicipio: vi.fn(),
    eliminarMunicipio: vi.fn(),
    listarParroquias: vi.fn(),
    obtenerParroquia: vi.fn(),
    crearParroquia: vi.fn(),
    actualizarParroquia: vi.fn(),
    eliminarParroquia: vi.fn(),
  } as unknown as TerritorioService;

  const horariosServiceMock = {
    listarHorarios: vi.fn(),
    obtenerHorario: vi.fn(),
    obtenerOCrear: vi.fn(),
    crearHorario: vi.fn(),
    actualizarHorario: vi.fn(),
    eliminarHorario: vi.fn(),
  } as unknown as HorariosService;

  let estadosController: EstadosController;
  let municipiosController: MunicipiosController;
  let parroquiasController: ParroquiasController;
  let horariosController: HorariosController;

  beforeEach(() => {
    vi.clearAllMocks();
    estadosController = new EstadosController(territorioServiceMock);
    municipiosController = new MunicipiosController(territorioServiceMock);
    parroquiasController = new ParroquiasController(territorioServiceMock);
    horariosController = new HorariosController(horariosServiceMock);
  });

  it('debe validar CrearEstadoDto exigiendo al menos un municipio inicial (RR-01)', async () => {
    const invalido = plainToInstance(CrearEstadoDto, {
      nombre: 'Amazonas',
      municipiosIniciales: [],
    });
    const errores = await validate(invalido);
    expect(errores.length).toBeGreaterThan(0);

    const valido = plainToInstance(CrearEstadoDto, {
      nombre: 'Amazonas',
      municipiosIniciales: ['Atures'],
    });
    expect(await validate(valido)).toHaveLength(0);
  });

  it('debe validar CrearHorarioDto aceptando tildes (miércoles, sábado) y formato HH:mm', async () => {
    const valido = plainToInstance(CrearHorarioDto, {
      diaSemana: 'miércoles',
      horaApertura: '08:00',
      horaCierre: '16:00',
    });
    expect(await validate(valido)).toHaveLength(0);

    const invalido = plainToInstance(CrearHorarioDto, {
      diaSemana: 'miercoles',
      horaApertura: '25:00',
      horaCierre: '16:00',
    });
    const errores = await validate(invalido);
    expect(errores.length).toBeGreaterThanOrEqual(2);
  });

  it('debe proteger todas las escrituras con @Roles(Rol.ADMINISTRADOR) y dejar lecturas abiertas a autenticados', () => {
    const reflector = (target: object, key: string | symbol) =>
      Reflect.getMetadata(ROLES_KEY, Object.getOwnPropertyDescriptor(target, key)?.value) as
        | Rol[]
        | undefined;

    expect(reflector(EstadosController.prototype, 'listar')).toBeUndefined();
    expect(reflector(EstadosController.prototype, 'listarMunicipiosPorEstado')).toBeUndefined();
    expect(reflector(EstadosController.prototype, 'crear')).toEqual([Rol.ADMINISTRADOR]);
    expect(reflector(EstadosController.prototype, 'eliminar')).toEqual([Rol.ADMINISTRADOR]);

    expect(reflector(MunicipiosController.prototype, 'listarParroquiasPorMunicipio')).toBeUndefined();
    expect(reflector(MunicipiosController.prototype, 'crear')).toEqual([Rol.ADMINISTRADOR]);

    expect(reflector(ParroquiasController.prototype, 'listar')).toBeUndefined();
    expect(reflector(ParroquiasController.prototype, 'eliminar')).toEqual([Rol.ADMINISTRADOR]);

    expect(reflector(HorariosController.prototype, 'listar')).toBeUndefined();
    expect(reflector(HorariosController.prototype, 'obtenerOCrear')).toEqual([Rol.ADMINISTRADOR]);
  });

  it('debe devolver HTTP 200 en obtener-o-crear cuando ya existe y HTTP 201 cuando se crea', async () => {
    const statusMock = vi.fn();
    const resMock = { status: statusMock } as unknown as Response;

    vi.mocked(horariosServiceMock.obtenerOCrear)
      .mockResolvedValueOnce({
        horario: {
          id: 1,
          diaSemana: 'lunes',
          horaApertura: '08:00',
          horaCierre: '16:00',
          usos: { hitos: 0, comercios: 0, paradas: 0, total: 0 },
        },
        creado: false,
      })
      .mockResolvedValueOnce({
        horario: {
          id: 29,
          diaSemana: 'sábado',
          horaApertura: '09:00',
          horaCierre: '17:00',
          usos: { hitos: 0, comercios: 0, paradas: 0, total: 0 },
        },
        creado: true,
      });

    await horariosController.obtenerOCrear(
      { diaSemana: 'lunes', horaApertura: '08:00', horaCierre: '16:00' },
      resMock,
    );
    expect(statusMock).toHaveBeenCalledWith(HttpStatus.OK);

    await horariosController.obtenerOCrear(
      { diaSemana: 'sábado', horaApertura: '09:00', horaCierre: '17:00' },
      resMock,
    );
    expect(statusMock).toHaveBeenCalledWith(HttpStatus.CREATED);
  });

  it('debe delegar rutas jerárquicas de estados y municipios', async () => {
    await estadosController.listarMunicipiosPorEstado(14, { page: 1, limit: 100 });
    expect(territorioServiceMock.listarMunicipiosPorEstado).toHaveBeenCalledWith(14, {
      page: 1,
      limit: 100,
    });

    await municipiosController.listarParroquiasPorMunicipio(145, { page: 1, limit: 100 });
    expect(territorioServiceMock.listarParroquiasPorMunicipio).toHaveBeenCalledWith(145, {
      page: 1,
      limit: 100,
    });

    await parroquiasController.obtener(512);
    expect(territorioServiceMock.obtenerParroquia).toHaveBeenCalledWith(512);
  });
});
