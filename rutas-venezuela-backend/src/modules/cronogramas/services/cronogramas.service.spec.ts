import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { DataSource, EntityManager } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type { HitoDetalle } from '../../hitos/models/hito.model.js';
import type { HitosService } from '../../hitos/services/hitos.service.js';
import { CronogramasService } from './cronogramas.service.js';

const ADMIN_SESION: UsuarioSesion = { id: 1, rol: Rol.ADMINISTRADOR };
const ENTE_SESION: UsuarioSesion = { id: 1, rol: Rol.ENTE_PUBLICO };
const VISITANTE_SESION: UsuarioSesion = { id: 1, rol: Rol.VISITANTE };

function crearHitoDetalle(overrides: Partial<HitoDetalle> = {}): HitoDetalle {
  return {
    id: 2,
    nombre: 'Panteón Nacional',
    descripcion: 'Mausoleo nacional.',
    estadoOperativo: 'disponible',
    libreAcceso: false,
    admiteActividades: true,
    categorias: ['monumento', 'histórico'],
    parroquia: { id: 15, nombre: 'Altagracia' },
    municipio: { id: 12, nombre: 'Libertador' },
    estado: { id: 10, nombre: 'Distrito Capital' },
    ubicacion: {
      id: 2,
      latitud: 10.5127,
      longitud: -66.9123,
      elevacionSobreNivelMar: 920,
      alturaDentroEstructura: 0,
    },
    enMiCompetencia: true,
    horarios: [],
    hitosMismaCoordenada: [],
    resumenOperativo: {
      actividadesActivas: 2,
      totalCronogramas: 1,
      totalRutas: 1,
      totalPuntosRa: 1,
    },
    ...overrides,
  };
}

function crearFilaCronograma(overrides: Record<string, unknown> = {}) {
  return {
    id_cronograma: '3',
    id_hito: '2',
    nombre_cronograma: 'Jornadas de Memoria Histórica',
    fecha_inicio: '2026-10-01',
    fecha_fin: '2026-12-15',
    estado_cronograma: 'Activo',
    total_actividades: '2',
    activas: '1',
    canceladas: '0',
    finalizadas: '1',
    ...overrides,
  };
}

describe('CronogramasService', () => {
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

  const obtenerHitoMock = vi.fn();
  const hitosServiceMock = {
    obtenerHito: obtenerHitoMock,
  } as unknown as HitosService;

  let service: CronogramasService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new CronogramasService(dataSourceMock, hitosServiceMock);
  });

  it('debe listar cronogramas paginados por hito con conteos y filtros', async () => {
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([crearFilaCronograma()]);

    const res = await service.listarPorHito(
      2,
      {
        page: 1,
        limit: 10,
        order: 'ASC',
        sortBy: 'fechaInicio',
        estado: 'Activo',
        q: 'Memoria',
      },
      VISITANTE_SESION,
    );

    expect(res.hito.id).toBe(2);
    expect(res.data).toHaveLength(1);
    expect(res.data[0].conteoActividades).toEqual({
      total: 2,
      activas: 1,
      canceladas: 0,
      finalizadas: 1,
    });
    expect(res.meta.total).toBe(1);
  });

  it('debe rechazar rango desde > hasta en listarPorHito', async () => {
    await expect(
      service.listarPorHito(
        2,
        { page: 1, limit: 10, order: 'ASC', desde: '2026-12-10', hasta: '2026-12-01' },
        VISITANTE_SESION,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe crear un cronograma con actividades en transacción y asignar costo 0 en hito libreAcceso', async () => {
    obtenerHitoMock
      .mockResolvedValueOnce(crearHitoDetalle({ libreAcceso: true, enMiCompetencia: false }))
      .mockResolvedValueOnce(crearHitoDetalle({ libreAcceso: true, enMiCompetencia: false }));

    managerQueryMock
      .mockResolvedValueOnce([{ id_cronograma: '21' }])
      .mockResolvedValueOnce([]);

    queryMock
      .mockResolvedValueOnce([
        crearFilaCronograma({
          id_cronograma: '21',
          nombre_cronograma: 'Festival Navidad',
          fecha_inicio: '2026-12-01',
          fecha_fin: '2026-12-31',
          total_actividades: '1',
          activas: '1',
          canceladas: '0',
          finalizadas: '0',
        }),
      ])
      .mockResolvedValueOnce([
        {
          id_actividad: '41',
          id_cronograma: '21',
          nombre_actividad: 'Concierto inaugural',
          fecha_act: '2026-12-05',
          tipo_act: 'concierto',
          hora_inicio: '18:00',
          hora_fin: '20:00',
          cupo_maximo: '100',
          costo_entrada: '0.00',
          estado_actividad: 'Activa',
        },
      ]);

    const res = await service.crear(
      2,
      {
        nombre: 'Festival Navidad',
        fechaInicio: '2026-12-01',
        fechaFin: '2026-12-31',
        actividades: [
          {
            nombre: 'Concierto inaugural',
            tipo: ' Concierto ',
            fecha: '2026-12-05',
            horaInicio: '18:00',
            horaFin: '20:00',
            cupoMaximo: 100,
          },
        ],
      },
      ADMIN_SESION,
    );

    expect(transactionMock).toHaveBeenCalledTimes(1);
    expect(managerQueryMock.mock.calls[0][1][3]).toBe('2026-12-31 23:59:59');
    expect(managerQueryMock.mock.calls[1][1][3]).toBe('concierto');
    expect(managerQueryMock.mock.calls[1][1][7]).toBe(0);
    expect(res.actividades).toHaveLength(1);
  });

  it('debe bloquear creación si ente_publico no tiene competencia territorial (D-26)', async () => {
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle({ enMiCompetencia: false }));

    await expect(
      service.crear(
        2,
        {
          nombre: 'Festival',
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-10',
          actividades: [
            {
              nombre: 'Charla',
              tipo: 'charla',
              fecha: '2026-12-02',
              horaInicio: '10:00',
              horaFin: '12:00',
            },
          ],
        },
        ENTE_SESION,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe rechazar creación con RR-12 cuando el hito está clausurado o cerrado', async () => {
    obtenerHitoMock.mockResolvedValueOnce(
      crearHitoDetalle({
        estadoOperativo: 'clausurado temporalmente',
        admiteActividades: false,
      }),
    );

    await expect(
      service.crear(
        2,
        {
          nombre: 'Festival',
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-10',
          actividades: [
            {
              nombre: 'Charla',
              tipo: 'charla',
              fecha: '2026-12-02',
              horaInicio: '10:00',
              horaFin: '12:00',
            },
          ],
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('debe validar RR-09, RR-11 y RR-10 al crear cronograma', async () => {
    obtenerHitoMock.mockResolvedValue(crearHitoDetalle());

    await expect(
      service.crear(
        2,
        {
          nombre: 'Inverso',
          fechaInicio: '2026-12-15',
          fechaFin: '2026-12-01',
          actividades: [
            {
              nombre: 'Charla',
              tipo: 'charla',
              fecha: '2026-12-05',
              horaInicio: '10:00',
              horaFin: '12:00',
            },
          ],
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(/RR-09/);

    await expect(
      service.crear(
        2,
        {
          nombre: 'Fuera de rango',
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-10',
          actividades: [
            {
              nombre: 'Charla',
              tipo: 'charla',
              fecha: '2026-12-20',
              horaInicio: '10:00',
              horaFin: '12:00',
            },
          ],
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(/RR-11/);

    await expect(
      service.crear(
        2,
        {
          nombre: 'Horas malas',
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-10',
          actividades: [
            {
              nombre: 'Charla',
              tipo: 'charla',
              fecha: '2026-12-02',
              horaInicio: '14:00',
              horaFin: '12:00',
            },
          ],
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(/RR-10/);
  });

  it('debe mapear uq_cronograma_clave a ConflictException (409)', async () => {
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());
    transactionMock.mockRejectedValueOnce({
      code: '23505',
      constraint: 'uq_cronograma_clave',
    });

    await expect(
      service.crear(
        2,
        {
          nombre: 'Repetido',
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-10',
          actividades: [
            {
              nombre: 'Charla',
              tipo: 'charla',
              fecha: '2026-12-02',
              horaInicio: '10:00',
              horaFin: '12:00',
            },
          ],
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('debe bloquear reprogramación de fechas si cronograma está Finalizado (RR-13) y si deja actividades fuera (RR-11)', async () => {
    queryMock
      .mockResolvedValueOnce([crearFilaCronograma({ estado_cronograma: 'Finalizado' })])
      .mockResolvedValueOnce([]);
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());

    await expect(
      service.actualizar(3, { fechaFin: '2026-12-30' }, ADMIN_SESION),
    ).rejects.toThrow(/RR-13/);

    queryMock
      .mockResolvedValueOnce([crearFilaCronograma({ estado_cronograma: 'Activo' })])
      .mockResolvedValueOnce([
        {
          id_actividad: '5',
          id_cronograma: '3',
          nombre_actividad: 'Exposición',
          fecha_act: '2026-10-01',
          tipo_act: 'exposición',
          hora_inicio: '10:00',
          hora_fin: '17:00',
          cupo_maximo: null,
          costo_entrada: null,
          estado_actividad: 'Activa',
        },
      ]);
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());

    await expect(
      service.actualizar(3, { fechaInicio: '2026-11-01' }, ADMIN_SESION),
    ).rejects.toThrow(/RR-11/);
  });

  it('debe eliminar cronograma existente y reportar actividadesEliminadas', async () => {
    queryMock
      .mockResolvedValueOnce([crearFilaCronograma({ total_actividades: '2' })])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());

    const res = await service.eliminar(3, ENTE_SESION);
    expect(res).toEqual({
      mensaje: 'Cronograma eliminado definitivamente junto con sus actividades.',
      id: 3,
      actividadesEliminadas: 2,
    });
  });

  it('debe lanzar NotFoundException cuando el cronograma no existe', async () => {
    queryMock.mockResolvedValueOnce([]);
    await expect(service.obtenerPorId(999, ADMIN_SESION)).rejects.toThrow(NotFoundException);
  });
});
