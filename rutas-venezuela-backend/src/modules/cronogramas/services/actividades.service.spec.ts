import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import type { HitoDetalle } from '../../hitos/models/hito.model.js';
import type { HitosService } from '../../hitos/services/hitos.service.js';
import { ActividadesService } from './actividades.service.js';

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
      actividadesActivas: 1,
      totalCronogramas: 1,
      totalRutas: 1,
      totalPuntosRa: 1,
    },
    ...overrides,
  };
}

function crearFilaActividad(overrides: Record<string, unknown> = {}) {
  return {
    id_actividad: '6',
    id_cronograma: '3',
    nombre_actividad: 'Recital de poesía',
    fecha_act: '2026-11-07',
    tipo_act: 'recital',
    hora_inicio: '17:00',
    hora_fin: '19:00',
    cupo_maximo: '60',
    costo_entrada: '0.00',
    estado_actividad: 'Activa',
    cronograma_nombre: 'Jornadas de Memoria Histórica',
    cronograma_fecha_inicio: '2026-10-01',
    cronograma_fecha_fin: '2026-12-15',
    cronograma_estado: 'Activo',
    id_hito: '2',
    total_en_cronograma: '2',
    ...overrides,
  };
}

describe('ActividadesService', () => {
  const queryMock = vi.fn();
  const dataSourceMock = {
    query: queryMock,
  } as unknown as DataSource;

  const obtenerHitoMock = vi.fn();
  const hitosServiceMock = {
    obtenerHito: obtenerHitoMock,
  } as unknown as HitosService;

  let service: ActividadesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ActividadesService(dataSourceMock, hitosServiceMock);
  });

  it('debe listar actividades paginadas por hito con filtros de REQ-32 e idCronograma', async () => {
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([crearFilaActividad()]);

    const res = await service.listarPorHito(
      2,
      {
        page: 1,
        limit: 20,
        order: 'ASC',
        sortBy: 'horaInicio',
        idCronograma: 3,
        tipo: ' Recital ',
        estado: 'Activa',
        desde: '2026-11-01',
        hasta: '2026-11-30',
      },
      VISITANTE_SESION,
    );

    expect(res.filtros.idCronograma).toBe(3);
    expect(res.filtros.tipo).toBe('recital');
    expect(res.data).toHaveLength(1);
    expect(res.data[0].costoEntrada).toBe(0);
    expect(res.data[0].cupoMaximo).toBe(60);
  });

  it('debe listar catálogo de tipos de actividad con conteos', async () => {
    queryMock.mockResolvedValueOnce([
      { tipo: 'charla', total_actividades: '4' },
      { tipo: 'taller', total_actividades: '6' },
    ]);

    const res = await service.listarTipos({ idHito: 2 });
    expect(res.data).toEqual([
      { tipo: 'charla', totalActividades: 4 },
      { tipo: 'taller', totalActividades: 6 },
    ]);
  });

  it('debe rechazar creación si el cronograma está Finalizado (RR-13)', async () => {
    queryMock.mockResolvedValueOnce([
      {
        id_cronograma: '3',
        id_hito: '2',
        nombre_cronograma: 'Jornadas pasadas',
        fecha_inicio: '2026-07-01',
        fecha_fin: '2026-07-31',
        estado_cronograma: 'Finalizado',
      },
    ]);
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());

    await expect(
      service.crear(
        3,
        {
          nombre: 'Charla',
          tipo: 'charla',
          fecha: '2026-07-10',
          horaInicio: '10:00',
          horaFin: '12:00',
        },
        ADMIN_SESION,
      ),
    ).rejects.toThrow(/RR-13/);
  });

  it('debe permitir editar una actividad Cancelada aun si el hito está clausurado (M-08 §8.2)', async () => {
    queryMock
      .mockResolvedValueOnce([crearFilaActividad({ estado_actividad: 'Cancelada' })])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        crearFilaActividad({ estado_actividad: 'Cancelada', nombre_actividad: 'Recital ajustado' }),
      ]);
    obtenerHitoMock
      .mockResolvedValueOnce(
        crearHitoDetalle({
          estadoOperativo: 'clausurado temporalmente',
          admiteActividades: false,
        }),
      )
      .mockResolvedValueOnce(
        crearHitoDetalle({
          estadoOperativo: 'clausurado temporalmente',
          admiteActividades: false,
        }),
      );

    const res = await service.actualizar(6, { nombre: 'Recital ajustado' }, ADMIN_SESION);
    expect(res.nombre).toBe('Recital ajustado');
  });

  it('debe bloquear edición de actividad Activa si el hito no admite actividades (RR-12)', async () => {
    queryMock.mockResolvedValueOnce([crearFilaActividad({ estado_actividad: 'Activa' })]);
    obtenerHitoMock.mockResolvedValueOnce(
      crearHitoDetalle({
        estadoOperativo: 'cerrado permanentemente',
        admiteActividades: false,
      }),
    );

    await expect(
      service.actualizar(6, { nombre: 'Intento' }, ADMIN_SESION),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('debe cancelar una actividad Activa y rechazar con 409 si ya estaba Cancelada o Finalizada', async () => {
    queryMock
      .mockResolvedValueOnce([crearFilaActividad({ estado_actividad: 'Activa' })])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([crearFilaActividad({ estado_actividad: 'Cancelada' })]);
    obtenerHitoMock
      .mockResolvedValueOnce(crearHitoDetalle())
      .mockResolvedValueOnce(crearHitoDetalle());

    const cancelada = await service.cancelar(6, ENTE_SESION);
    expect(cancelada.estado).toBe('Cancelada');

    queryMock.mockResolvedValueOnce([crearFilaActividad({ estado_actividad: 'Finalizada' })]);
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());
    await expect(service.cancelar(6, ENTE_SESION)).rejects.toThrow(ConflictException);
  });

  it('debe impedir eliminar la única actividad del cronograma (RR-08) y eliminar cuando hay más', async () => {
    queryMock.mockResolvedValueOnce([crearFilaActividad({ total_en_cronograma: '1' })]);
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());

    await expect(service.eliminar(6, ADMIN_SESION)).rejects.toThrow(/RR-08/);

    queryMock
      .mockResolvedValueOnce([crearFilaActividad({ total_en_cronograma: '2' })])
      .mockResolvedValueOnce([]);
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle());

    const res = await service.eliminar(6, ADMIN_SESION);
    expect(res).toEqual({
      mensaje: 'Actividad eliminada definitivamente.',
      id: 6,
      idCronograma: 3,
    });
  });

  it('debe validar competencia de ente_publico al modificar actividad (403) y 404 si no existe', async () => {
    queryMock.mockResolvedValueOnce([]);
    await expect(service.obtenerPorId(999, ADMIN_SESION)).rejects.toThrow(NotFoundException);

    queryMock.mockResolvedValueOnce([crearFilaActividad()]);
    obtenerHitoMock.mockResolvedValueOnce(crearHitoDetalle({ enMiCompetencia: false }));
    await expect(service.cancelar(6, ENTE_SESION)).rejects.toThrow(ForbiddenException);
  });
});
