import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UbicacionesService } from './ubicaciones.service.js';

describe('UbicacionesService', () => {
  const queryMock = vi.fn();
  const dataSourceMock = {
    query: queryMock,
  } as unknown as DataSource;

  let service: UbicacionesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new UbicacionesService(dataSourceMock);
  });

  it('debe listar ubicaciones paginadas con filtros y conteo de usos', async () => {
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([
        {
          id_ubicacion_geografica: '19',
          latitud: '10.063900',
          longitud: '-69.311700',
          elevacion_sobre_nivel_mar: '565.00',
          altura_dentro_estructura: '75.00',
          usos_hitos: '1',
          usos_comercios: '0',
          usos_paradas: '0',
        },
      ]);

    const res = await service.listarUbicaciones({
      page: 1,
      limit: 10,
      sortBy: 'altura',
      order: 'DESC',
      soloSinUso: false,
      q: '10.06',
    });

    expect(res.data).toEqual([
      {
        id: 19,
        latitud: 10.0639,
        longitud: -69.3117,
        elevacionSobreNivelMar: 565,
        alturaDentroEstructura: 75,
        usos: { hitos: 1, comercios: 0, paradas: 0, total: 1 },
      },
    ]);
    expect(res.meta).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
      sortBy: 'altura',
      order: 'DESC',
    });
  });

  it('debe retornar creada: false en obtenerOCrear cuando ya existe la cuádrupla exacta', async () => {
    queryMock.mockResolvedValueOnce([
      {
        id_ubicacion_geografica: '8',
        latitud: '8.597900',
        longitud: '-71.143500',
        elevacion_sobre_nivel_mar: '1600.00',
        altura_dentro_estructura: '0.00',
        usos_hitos: '1',
        usos_comercios: '0',
        usos_paradas: '0',
      },
    ]);

    const res = await service.obtenerOCrear({
      latitud: 8.5979,
      longitud: -71.1435,
      elevacionSobreNivelMar: 1600,
      alturaDentroEstructura: 0,
    });

    expect(res.creada).toBe(false);
    expect(res.ubicacion.id).toBe(8);
  });

  it('debe insertar y retornar creada: true en obtenerOCrear cuando no existe', async () => {
    queryMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id_ubicacion_geografica: '61' }])
      .mockResolvedValueOnce([
        {
          id_ubicacion_geografica: '61',
          latitud: '8.598420',
          longitud: '-71.144610',
          elevacion_sobre_nivel_mar: '1628.00',
          altura_dentro_estructura: '32.50',
          usos_hitos: '0',
          usos_comercios: '0',
          usos_paradas: '0',
        },
      ]);

    const res = await service.obtenerOCrear({
      latitud: 8.59842,
      longitud: -71.14461,
      elevacionSobreNivelMar: 1628,
      alturaDentroEstructura: 32.5,
    });

    expect(res.creada).toBe(true);
    expect(res.ubicacion.id).toBe(61);
    expect(res.ubicacion.alturaDentroEstructura).toBe(32.5);
  });

  it('debe validar RR-02 en obtenerOCrear y actualizarUbicacion', async () => {
    await expect(
      service.obtenerOCrear({
        latitud: 95,
        longitud: -66.9,
        elevacionSobreNivelMar: 900,
        alturaDentroEstructura: 0,
      }),
    ).rejects.toThrow(BadRequestException);

    queryMock.mockResolvedValueOnce([
      {
        id_ubicacion_geografica: '1',
        latitud: '10.506100',
        longitud: '-66.914600',
        elevacion_sobre_nivel_mar: '900.00',
        altura_dentro_estructura: '0.00',
        usos_hitos: '1',
        usos_comercios: '0',
        usos_paradas: '0',
      },
    ]);

    await expect(
      service.actualizarUbicacion(1, { alturaDentroEstructura: -1 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe rechazar con 409 Conflict si actualizarUbicacion colisiona con uq_ubicacion_geografica_clave', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          id_ubicacion_geografica: '1',
          latitud: '10.506100',
          longitud: '-66.914600',
          elevacion_sobre_nivel_mar: '900.00',
          altura_dentro_estructura: '0.00',
          usos_hitos: '1',
          usos_comercios: '0',
          usos_paradas: '0',
        },
      ])
      .mockRejectedValueOnce({ code: '23505' });

    await expect(
      service.actualizarUbicacion(1, { elevacionSobreNivelMar: 920 }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe eliminar físicamente solo si usos.total === 0 y rechazar con 409 si está en uso', async () => {
    queryMock.mockResolvedValueOnce([
      {
        id_ubicacion_geografica: '1',
        latitud: '10.506100',
        longitud: '-66.914600',
        elevacion_sobre_nivel_mar: '900.00',
        altura_dentro_estructura: '0.00',
        usos_hitos: '1',
        usos_comercios: '0',
        usos_paradas: '0',
      },
    ]);
    await expect(service.eliminarUbicacion(1)).rejects.toThrow(ConflictException);

    queryMock
      .mockResolvedValueOnce([
        {
          id_ubicacion_geografica: '61',
          latitud: '10.000000',
          longitud: '-66.000000',
          elevacion_sobre_nivel_mar: '100.00',
          altura_dentro_estructura: '0.00',
          usos_hitos: '0',
          usos_comercios: '0',
          usos_paradas: '0',
        },
      ])
      .mockResolvedValueOnce([]);

    const eliminado = await service.eliminarUbicacion(61);
    expect(eliminado).toEqual({
      mensaje: 'Ubicación geográfica eliminada correctamente.',
      id: 61,
    });
  });

  it('debe lanzar NotFoundException cuando la ubicación no existe', async () => {
    queryMock.mockResolvedValueOnce([]);
    await expect(service.obtenerUbicacion(999)).rejects.toThrow(NotFoundException);
  });
});
