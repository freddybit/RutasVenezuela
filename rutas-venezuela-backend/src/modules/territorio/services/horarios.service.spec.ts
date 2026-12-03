import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HorariosService } from './horarios.service.js';

describe('HorariosService', () => {
  const queryMock = vi.fn();
  const dataSourceMock = {
    query: queryMock,
  } as unknown as DataSource;

  let service: HorariosService;

  beforeEach(() => {
    queryMock.mockReset();
    service = new HorariosService(dataSourceMock);
  });

  it('debe listar horarios formateando TIME(0) como HH:mm y calculando usos', async () => {
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([
        {
          id_horario: '9',
          dia_semana: 'miércoles',
          hora_apertura: '08:00:00',
          hora_cierre: '16:00:00',
          usos_hitos: '2',
          usos_comercios: '1',
          usos_paradas: '3',
        },
      ]);

    const res = await service.listarHorarios({ page: 1, limit: 10 });

    expect(res.data).toEqual([
      {
        id: 9,
        diaSemana: 'miércoles',
        horaApertura: '08:00',
        horaCierre: '16:00',
        usos: { hitos: 2, comercios: 1, paradas: 3, total: 6 },
      },
    ]);
  });

  it('debe rechazar horaApertura >= horaCierre (RR-03)', async () => {
    await expect(
      service.crearHorario({
        diaSemana: 'lunes',
        horaApertura: '18:00',
        horaCierre: '18:00',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.crearHorario({
        diaSemana: 'sábado',
        horaApertura: '20:00',
        horaCierre: '10:00',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe reutilizar un horario existente en obtenerOCrear con creado=false', async () => {
    queryMock.mockResolvedValueOnce([
      {
        id_horario: '1',
        dia_semana: 'lunes',
        hora_apertura: '08:00:00',
        hora_cierre: '16:00:00',
        usos_hitos: '1',
        usos_comercios: '0',
        usos_paradas: '0',
      },
    ]);

    const res = await service.obtenerOCrear({
      diaSemana: 'lunes',
      horaApertura: '08:00',
      horaCierre: '16:00',
    });

    expect(res.creado).toBe(false);
    expect(res.horario.id).toBe(1);
    expect(queryMock).toHaveBeenCalledTimes(1);
  });

  it('debe crear el horario cuando no existe en obtenerOCrear con creado=true', async () => {
    queryMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id_horario: '29' }])
      .mockResolvedValueOnce([
        {
          id_horario: '29',
          dia_semana: 'sábado',
          hora_apertura: '09:30:00',
          hora_cierre: '17:30:00',
          usos_hitos: '0',
          usos_comercios: '0',
          usos_paradas: '0',
        },
      ]);

    const res = await service.obtenerOCrear({
      diaSemana: 'sábado',
      horaApertura: '09:30',
      horaCierre: '17:30',
    });

    expect(res.creado).toBe(true);
    expect(res.horario).toMatchObject({
      id: 29,
      diaSemana: 'sábado',
      horaApertura: '09:30',
      horaCierre: '17:30',
    });
  });

  it('debe bloquear eliminar un horario en uso (409) y lanzar 404 si no existe', async () => {
    queryMock.mockResolvedValueOnce([]);
    await expect(service.eliminarHorario(999)).rejects.toThrow(NotFoundException);

    queryMock.mockResolvedValueOnce([
      {
        id_horario: '1',
        dia_semana: 'lunes',
        hora_apertura: '08:00:00',
        hora_cierre: '16:00:00',
        usos_hitos: '2',
        usos_comercios: '0',
        usos_paradas: '0',
      },
    ]);

    await expect(service.eliminarHorario(1)).rejects.toThrow(ConflictException);
  });
});
