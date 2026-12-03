import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { DataSource, EntityManager } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type { HorariosService } from '../../territorio/services/horarios.service.js';
import { HitosService } from './hitos.service.js';
import type { UbicacionesService } from './ubicaciones.service.js';

const ADMIN_SESION: UsuarioSesion = { id: 1, rol: Rol.ADMINISTRADOR };
const ENTE_SESION: UsuarioSesion = { id: 1, rol: Rol.ENTE_PUBLICO };
const VISITANTE_SESION: UsuarioSesion = { id: 1, rol: Rol.VISITANTE };

function crearFilaHito(overrides: Record<string, unknown> = {}) {
  return {
    id_hito: '21',
    nombre_hito: 'Mirador de la torre de la Catedral',
    descripcion: 'Mirador en la torre del campanario.',
    estado_operativo: 'disponible',
    libre_acceso: false,
    id_parroquia: '24',
    nombre_parroquia: 'El Sagrario',
    id_municipio: '17',
    nombre_municipio: 'Libertador',
    id_estado: '15',
    nombre_estado: 'Mérida',
    id_ubicacion_geografica: '61',
    latitud: '8.598420',
    longitud: '-71.144610',
    elevacion_sobre_nivel_mar: '1628.00',
    altura_dentro_estructura: '32.50',
    categorias: ['arquitectura', 'mirador'],
    en_mi_competencia: false,
    ...overrides,
  };
}

describe('HitosService', () => {
  const queryMock = vi.fn();
  const managerQueryMock = vi.fn();
  const transactionMock = vi.fn(
    async (cb: (manager: EntityManager) => Promise<unknown>) =>
      cb({ query: managerQueryMock } as unknown as EntityManager),
  );
  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  const obtenerOCrearUbicacionMock = vi.fn();
  const ubicacionesServiceMock = {
    obtenerOCrear: obtenerOCrearUbicacionMock,
  } as unknown as UbicacionesService;

  const obtenerOCrearHorarioMock = vi.fn();
  const horariosServiceMock = {
    obtenerOCrear: obtenerOCrearHorarioMock,
  } as unknown as HorariosService;

  let service: HitosService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new HitosService(
      dataSourceMock,
      ubicacionesServiceMock,
      horariosServiceMock,
    );
  });

  it('debe listar hitos paginados y rechazar competencia=mia si el rol no es ente_publico', async () => {
    await expect(
      service.listarHitos({ page: 1, limit: 10, competencia: 'mia' } as never, VISITANTE_SESION),
    ).rejects.toThrow(BadRequestException);

    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([crearFilaHito({ en_mi_competencia: true })]);

    const res = await service.listarHitos(
      { page: 1, limit: 20, sortBy: 'nombre', order: 'ASC', competencia: 'mia' },
      ENTE_SESION,
    );

    expect(res.data).toHaveLength(1);
    expect(res.data[0].admiteActividades).toBe(true);
    expect(res.data[0].enMiCompetencia).toBe(true);
    expect(queryMock.mock.calls[0][0]).toContain('FROM competencia c_mia');
  });

  it('debe crear hito sin libre acceso en transacción normalizando categorías y derivando día especial (CA-01, CA-02)', async () => {
    obtenerOCrearUbicacionMock.mockResolvedValueOnce({
      ubicacion: {
        id: 61,
        latitud: 8.59842,
        longitud: -71.14461,
        elevacionSobreNivelMar: 1628,
        alturaDentroEstructura: 32.5,
      },
      creada: true,
    });
    obtenerOCrearHorarioMock
      .mockResolvedValueOnce({ horario: { id: 10 }, creado: false })
      .mockResolvedValueOnce({ horario: { id: 29 }, creado: true });

    // 1. parroquia existe, 2. insert hito, 3-4. categorias, 5-6. cuenta_con, 7-10. obtenerHito
    managerQueryMock
      .mockResolvedValueOnce([{ id_parroquia: '24' }])
      .mockResolvedValueOnce([{ id_hito: '21' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([crearFilaHito()])
      .mockResolvedValueOnce([
        {
          id_cuenta_con: '50',
          id_horario: '10',
          dia_semana: 'martes',
          hora_apertura: '09:00:00',
          hora_cierre: '16:00:00',
          dia_especial: false,
          fecha: null,
        },
        {
          id_cuenta_con: '51',
          id_horario: '29',
          dia_semana: 'jueves',
          hora_apertura: '09:00:00',
          hora_cierre: '12:00:00',
          dia_especial: true,
          fecha: '2026-12-24',
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          actividades_activas: '0',
          total_cronogramas: '0',
          total_rutas: '0',
          total_puntos_ra: '0',
        },
      ]);

    const creado = await service.crearHito(
      {
        idParroquia: 24,
        nombre: 'Mirador de la torre de la Catedral',
        descripcion: 'Mirador en la torre del campanario.',
        libreAcceso: false,
        categorias: [' Arquitectura ', 'MIRADOR', 'arquitectura'],
        ubicacion: {
          latitud: 8.59842,
          longitud: -71.14461,
          elevacionSobreNivelMar: 1628,
          alturaDentroEstructura: 32.5,
        },
        horarios: [
          { diaEspecial: false, diaSemana: 'martes', horaApertura: '09:00', horaCierre: '16:00' },
          // 2026-12-24 es jueves en UTC
          { diaEspecial: true, fecha: '2026-12-24', horaApertura: '09:00', horaCierre: '12:00' },
        ],
      },
      ADMIN_SESION,
    );

    expect(creado.id).toBe(21);
    expect(creado.categorias).toEqual(['arquitectura', 'mirador']);
    expect(obtenerOCrearHorarioMock).toHaveBeenNthCalledWith(
      2,
      { diaSemana: 'jueves', horaApertura: '09:00', horaCierre: '12:00' },
      expect.any(Object),
    );
  });

  it('debe rechazar violaciones de RR-05, RR-06, RR-07, RR-03 y horarios duplicados en cuenta_con', async () => {
    await expect(
      service.crearHito(
        {
          idParroquia: 24,
          nombre: 'Hito sin categoría',
          libreAcceso: true,
          categorias: ['   '],
          ubicacion: {
            latitud: 8.59,
            longitud: -71.14,
            elevacionSobreNivelMar: 1600,
            alturaDentroEstructura: 0,
          },
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.crearHito(
        {
          idParroquia: 24,
          nombre: 'Hito sin horario',
          libreAcceso: false,
          categorias: ['histórico'],
          ubicacion: {
            latitud: 8.59,
            longitud: -71.14,
            elevacionSobreNivelMar: 1600,
            alturaDentroEstructura: 0,
          },
          horarios: [],
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.crearHito(
        {
          idParroquia: 24,
          nombre: 'Hito día especial inválido',
          libreAcceso: false,
          categorias: ['histórico'],
          ubicacion: {
            latitud: 8.59,
            longitud: -71.14,
            elevacionSobreNivelMar: 1600,
            alturaDentroEstructura: 0,
          },
          horarios: [
            {
              diaEspecial: true,
              fecha: '2026-02-30',
              horaApertura: '09:00',
              horaCierre: '12:00',
            },
          ],
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.crearHito(
        {
          idParroquia: 24,
          nombre: 'Hito horario duplicado',
          libreAcceso: false,
          categorias: ['histórico'],
          ubicacion: {
            latitud: 8.59,
            longitud: -71.14,
            elevacionSobreNivelMar: 1600,
            alturaDentroEstructura: 0,
          },
          horarios: [
            { diaEspecial: false, diaSemana: 'lunes', horaApertura: '09:00', horaCierre: '12:00' },
            { diaEspecial: false, diaSemana: 'lunes', horaApertura: '09:00', horaCierre: '12:00' },
          ],
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('debe lanzar ConflictException ante uq_hito_clave en crearHito (CA-03)', async () => {
    obtenerOCrearUbicacionMock.mockResolvedValueOnce({ ubicacion: { id: 8 }, creada: false });
    managerQueryMock
      .mockResolvedValueOnce([{ id_parroquia: '24' }])
      .mockRejectedValueOnce({ code: '23505', constraint: 'uq_hito_clave' });

    await expect(
      service.crearHito(
        {
          idParroquia: 24,
          nombre: 'Catedral Basílica Menor de Mérida',
          libreAcceso: true,
          categorias: ['religioso'],
          ubicacion: {
            latitud: 8.5979,
            longitud: -71.1435,
            elevacionSobreNivelMar: 1600,
            alturaDentroEstructura: 0,
          },
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('debe verificar nombre disponible y listar hitos en la misma coordenada (CA-03, CA-04)', async () => {
    queryMock.mockResolvedValueOnce([{ id_hito: '8', nombre_hito: 'Catedral' }]);
    const verif = await service.verificarNombre({ idParroquia: 24, nombre: 'Catedral' });
    expect(verif).toEqual({
      disponible: false,
      hitoExistente: { id: 8, nombre: 'Catedral' },
    });

    queryMock.mockResolvedValueOnce([
      {
        id_hito: '21',
        nombre_hito: 'Mirador',
        estado_operativo: 'disponible',
        nombre_parroquia: 'El Sagrario',
        elevacion_sobre_nivel_mar: '1628.00',
        altura_dentro_estructura: '32.50',
      },
      {
        id_hito: '8',
        nombre_hito: 'Catedral',
        estado_operativo: 'disponible',
        nombre_parroquia: 'El Sagrario',
        elevacion_sobre_nivel_mar: '1600.00',
        altura_dentro_estructura: '0.00',
      },
    ]);
    const misma = await service.buscarMismaCoordenada({ latitud: 8.5979, longitud: -71.1435 });
    expect(misma.total).toBe(2);
    expect(misma.data[0].alturaDentroEstructura).toBe(32.5);
  });

  it('debe permitir cambiarEstado a ente_publico dentro de su competencia y rechazar 403 fuera de ella (CA-08)', async () => {
    // Obtener hito inicial (4 queries: hito, horarios, mismaCoord, resumenOp)
    queryMock
      .mockResolvedValueOnce([crearFilaHito({ en_mi_competencia: false })])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { actividades_activas: '2', total_cronogramas: '1', total_rutas: '0', total_puntos_ra: '0' },
      ])
      // competencia check -> vacía
      .mockResolvedValueOnce([]);

    await expect(
      service.cambiarEstado(21, { estadoOperativo: 'clausurado temporalmente' }, ENTE_SESION),
    ).rejects.toThrow(ForbiddenException);

    // Dentro de competencia -> cancela 2 actividades
    queryMock
      .mockResolvedValueOnce([crearFilaHito({ en_mi_competencia: true })])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { actividades_activas: '2', total_cronogramas: '1', total_rutas: '0', total_puntos_ra: '0' },
      ])
      .mockResolvedValueOnce([{ existe: 1 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        crearFilaHito({ estado_operativo: 'clausurado temporalmente', en_mi_competencia: true }),
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { actividades_activas: '0', total_cronogramas: '1', total_rutas: '0', total_puntos_ra: '0' },
      ]);

    const res = await service.cambiarEstado(
      21,
      { estadoOperativo: 'clausurado temporalmente' },
      ENTE_SESION,
    );
    expect(res.hito.estadoOperativo).toBe('clausurado temporalmente');
    expect(res.hito.admiteActividades).toBe(false);
    expect(res.actividadesCanceladas).toBe(2);
  });

  it('debe aplicar borrado lógico (cerrado permanentemente) sin ejecutar DELETE FROM hito (CA-07)', async () => {
    queryMock
      .mockResolvedValueOnce([crearFilaHito()])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { actividades_activas: '3', total_cronogramas: '1', total_rutas: '1', total_puntos_ra: '0' },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([crearFilaHito({ estado_operativo: 'cerrado permanentemente' })])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { actividades_activas: '0', total_cronogramas: '1', total_rutas: '1', total_puntos_ra: '0' },
      ]);

    const res = await service.eliminarHitoLogico(21, ADMIN_SESION);
    expect(res.estadoOperativo).toBe('cerrado permanentemente');
    expect(res.actividadesCanceladas).toBe(3);
    const updateCall = queryMock.mock.calls.find((call) =>
      String(call[0]).includes("estado_operativo = 'cerrado permanentemente'"),
    );
    expect(updateCall).toBeDefined();
    expect(
      queryMock.mock.calls.some((call) => String(call[0]).toUpperCase().includes('DELETE FROM HITO')),
    ).toBe(false);
  });

  it('debe lanzar NotFoundException si el hito no existe', async () => {
    queryMock.mockResolvedValueOnce([]);
    await expect(service.obtenerHito(999, ADMIN_SESION)).rejects.toThrow(NotFoundException);
  });
});
