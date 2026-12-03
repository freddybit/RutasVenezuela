import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EntesService } from './entes.service.js';

describe('EntesService', () => {
  const queryMock = vi.fn();
  const managerQueryMock = vi.fn();
  const transactionMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  let service: EntesService;

  beforeEach(() => {
    queryMock.mockReset();
    managerQueryMock.mockReset();
    transactionMock.mockReset();
    transactionMock.mockImplementation(async (cb: (m: { query: typeof managerQueryMock }) => unknown) =>
      cb({ query: managerQueryMock }),
    );
    service = new EntesService(dataSourceMock);
  });

  it('debe crear perfil, ente_publico y competencias en una transacción sin exponer contraseña', async () => {
    managerQueryMock
      .mockResolvedValueOnce([{ id_municipio: '12' }, { id_municipio: '17' }])
      .mockResolvedValueOnce([{ id_perfil: '90' }])
      .mockResolvedValueOnce([{ id_ente_publico: '21' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    queryMock
      .mockResolvedValueOnce([
        {
          id_ente_publico: '21',
          id_perfil: '90',
          rif: 'G-20099999-1',
          denominacion: 'Instituto de Cultura Andina',
          nivel_territorial: 'estadal',
          funcionario_enlace: 'María Suárez',
          decreto_adscripcion: 'Decreto N° 9001',
          total_competencias: '2',
        },
      ])
      .mockResolvedValueOnce([
        {
          id_competencia: '40',
          id_municipio: '12',
          nombre_municipio: 'Libertador',
          id_estado: '24',
          nombre_estado: 'Distrito Capital',
          total_hitos: '8',
        },
        {
          id_competencia: '41',
          id_municipio: '17',
          nombre_municipio: 'Libertador',
          id_estado: '14',
          nombre_estado: 'Mérida',
          total_hitos: '9',
        },
      ]);

    const detalle = await service.crearEnte({
      rif: 'g-20099999-1',
      denominacion: 'Instituto de Cultura Andina',
      nivelTerritorial: 'estadal',
      funcionarioEnlace: 'María Suárez',
      decretoAdscripcion: 'Decreto N° 9001',
      contrasena: '  clave.exacta  ',
      municipiosIds: [12, 17],
    });

    expect(managerQueryMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('INSERT INTO perfil'),
      ['  clave.exacta  '],
    );
    expect(detalle).not.toHaveProperty('contrasena');
    expect(detalle.rif).toBe('G-20099999-1');
    expect(detalle.competencias).toHaveLength(2);
  });

  it('debe rechazar creación si algún municipio de competencia no existe', async () => {
    managerQueryMock.mockResolvedValueOnce([{ id_municipio: '12' }]);

    await expect(
      service.crearEnte({
        rif: 'G-20099999-1',
        denominacion: 'Ente Prueba',
        nivelTerritorial: 'municipal',
        funcionarioEnlace: 'Juan Pérez',
        decretoAdscripcion: 'Decreto 1',
        contrasena: 'clave',
        municipiosIds: [12, 9999],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe traducir código 23505 a ConflictException (409)', async () => {
    managerQueryMock.mockRejectedValueOnce({
      driverError: { code: '23505', constraint: 'uq_ente_publico_clave' },
    });

    await expect(
      service.crearEnte({
        rif: 'G-20004111-3',
        denominacion: 'Duplicado',
        nivelTerritorial: 'nacional',
        funcionarioEnlace: 'Ana',
        decretoAdscripcion: 'Decreto',
        contrasena: 'clave',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe bloquear eliminar ente público con referencias en reporte_ruta (409)', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          id_ente_publico: '1',
          id_perfil: '61',
          rif: 'G-20004111-3',
          denominacion: 'MPPT',
          nivel_territorial: 'nacional',
          funcionario_enlace: 'Ana Lozada',
          decreto_adscripcion: 'Decreto 4013',
          total_competencias: '1',
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ total: '2' }]);

    await expect(service.eliminarEnte(1)).rejects.toThrow(ConflictException);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it('debe eliminar competencia, ente_publico y perfil en transacción cuando no hay reportes', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          id_ente_publico: '21',
          id_perfil: '90',
          rif: 'G-20099999-1',
          denominacion: 'Ente Temporal',
          nivel_territorial: 'municipal',
          funcionario_enlace: 'Ana',
          decreto_adscripcion: 'Decreto 1',
          total_competencias: '0',
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ total: '0' }]);
    managerQueryMock.mockResolvedValue([]);

    const res = await service.eliminarEnte(21);

    expect(transactionMock).toHaveBeenCalledOnce();
    expect(managerQueryMock).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('DELETE FROM perfil'),
      [90],
    );
    expect(res).toEqual({ mensaje: 'Ente público eliminado correctamente.', id: 21 });
  });

  it('debe retornar obtenerMiEnte con resumen calculado para ente_publico', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          id_ente_publico: '1',
          id_perfil: '61',
          rif: 'G-20004111-3',
          denominacion: 'Ministerio del Poder Popular para el Turismo',
          nivel_territorial: 'nacional',
          funcionario_enlace: 'Ana Beatriz Lozada',
          decreto_adscripcion: 'Decreto N° 4013',
          total_competencias: '2',
        },
      ])
      .mockResolvedValueOnce([
        {
          id_competencia: '1',
          id_municipio: '12',
          nombre_municipio: 'Libertador',
          id_estado: '24',
          nombre_estado: 'Distrito Capital',
          total_hitos: '8',
        },
        {
          id_competencia: '2',
          id_municipio: '17',
          nombre_municipio: 'Libertador',
          id_estado: '14',
          nombre_estado: 'Mérida',
          total_hitos: '9',
        },
      ]);

    const miEnte = await service.obtenerMiEnte(1);
    expect(miEnte.resumen).toEqual({ totalMunicipios: 2, totalHitosCompetencia: 17 });
  });

  it('debe lanzar NotFoundException si no existe el ente al consultar', async () => {
    queryMock.mockResolvedValueOnce([]);
    await expect(service.obtenerEnte(999)).rejects.toThrow(NotFoundException);
  });
});
