import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import { ResenasService } from './resenas.service.js';

describe('ResenasService', () => {
  const queryMock = vi.fn();
  const transactionMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  let service: ResenasService;

  beforeEach(() => {
    queryMock.mockReset();
    transactionMock.mockReset();
    service = new ResenasService(dataSourceMock);
  });

  it('debe validar XOR [RR-49] al crear reseña con hito y ruta simultáneamente', async () => {
    await expect(
      service.crearResena(
        {
          idHito: 1,
          idRutaTuristica: 2,
          calificacion: 5,
          indiceSeguridad: 5,
          opinion: 'Excelente recorrido cultural',
        },
        { id: 1, rol: Rol.VISITANTE },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe crear reseña con código RES-YYYY-NNNN y bloquear edición de terceros con 403', async () => {
    transactionMock.mockImplementation(async (cb: (mgr: unknown) => Promise<number>) =>
      cb({
        query: vi
          .fn()
          .mockResolvedValueOnce([{ id: '12' }])
          .mockResolvedValueOnce([]),
      }),
    );

    const filaMock = {
      id_evaluacion_experiencia: '12',
      codigo_resenia: 'RES-2026-0012',
      calificacion: '5',
      indice_seguridad: '4',
      fecha_emision: '2026-12-03T12:00:00.000Z',
      opinion: 'Recorrido muy bien cuidado',
      verificacion: true,
      estado_resenia: 'visible',
      id_visitante: '1',
      nombre_visitante: 'Carlos Pérez',
      id_hito: '4',
      nombre_hito: 'Panteón Nacional',
      id_ruta_turistica: null,
      nombre_recorrido: null,
      ubicacion_destino: 'Libertador, Distrito Capital',
    };

    queryMock.mockResolvedValueOnce([filaMock]);

    const res = await service.crearResena(
      {
        idHito: 4,
        calificacion: 5,
        indiceSeguridad: 4,
        opinion: 'Recorrido muy bien cuidado',
      },
      { id: 1, rol: Rol.VISITANTE },
    );

    expect(res.codigoResenia).toBe('RES-2026-0012');
    expect(res.tipoDestino).toBe('hito');

    queryMock.mockResolvedValueOnce([{ ...filaMock, id_visitante: '88' }]);
    await expect(
      service.actualizarResena(12, { opinion: 'Otro texto largo' }, { id: 1, rol: Rol.VISITANTE }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe ocultar o restaurar reseña mediante borrado lógico en moderación', async () => {
    const filaBase = {
      id_evaluacion_experiencia: '12',
      codigo_resenia: 'RES-2026-0012',
      calificacion: '4',
      indice_seguridad: '5',
      fecha_emision: '2026-12-03T12:00:00.000Z',
      opinion: 'Comentario moderado',
      verificacion: true,
      estado_resenia: 'visible',
      id_visitante: '1',
      nombre_visitante: 'Carlos Pérez',
      id_hito: null,
      nombre_hito: null,
      id_ruta_turistica: '1',
      nombre_recorrido: 'Ruta Bolivariana',
      ubicacion_destino: 'Libertador, Distrito Capital',
    };

    queryMock
      .mockResolvedValueOnce([filaBase])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...filaBase, estado_resenia: 'oculta por moderación' }]);

    const res = await service.moderarResena(12, { estadoResenia: 'oculta por moderación' });
    expect(res.estadoResenia).toBe('oculta por moderación');
  });
});
