import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TerritorioService } from './territorio.service.js';

describe('TerritorioService', () => {
  const queryMock = vi.fn();
  const managerQueryMock = vi.fn();
  const transactionMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  let service: TerritorioService;

  beforeEach(() => {
    queryMock.mockReset();
    managerQueryMock.mockReset();
    transactionMock.mockReset();
    transactionMock.mockImplementation(async (cb: (m: { query: typeof managerQueryMock }) => unknown) =>
      cb({ query: managerQueryMock }),
    );
    service = new TerritorioService(dataSourceMock);
  });

  describe('estados', () => {
    it('debe listar estados paginados convirtiendo totales a número', async () => {
      queryMock
        .mockResolvedValueOnce([{ total: '24' }])
        .mockResolvedValueOnce([
          {
            id_estado: '14',
            nombre_estado: 'Mérida',
            total_municipios: '23',
            total_parroquias: '86',
            total_hitos: '14',
          },
        ]);

      const res = await service.listarEstados({ page: 1, limit: 10, sortBy: 'nombre', order: 'ASC' });

      expect(res.data).toEqual([
        {
          id: 14,
          nombre: 'Mérida',
          totalMunicipios: 23,
          totalParroquias: 86,
          totalHitos: 14,
        },
      ]);
      expect(res.meta).toEqual({
        page: 1,
        limit: 10,
        total: 24,
        totalPages: 3,
        sortBy: 'nombre',
        order: 'ASC',
      });
    });

    it('debe crear estado con municipios iniciales en la misma transacción (RR-01)', async () => {
      managerQueryMock
        .mockResolvedValueOnce([{ id_estado: '25', nombre_estado: 'Territorio Insular' }])
        .mockResolvedValueOnce([
          { id_municipio: '336', id_estado: '25', nombre_municipio: 'Gran Roque' },
        ]);

      const creado = await service.crearEstado({
        nombre: '  Territorio Insular  ',
        municipiosIniciales: ['  Gran Roque  '],
      });

      expect(transactionMock).toHaveBeenCalledOnce();
      expect(creado).toEqual({
        id: 25,
        nombre: 'Territorio Insular',
        totalMunicipios: 1,
        totalParroquias: 0,
        totalHitos: 0,
        municipiosCreados: [{ id: 336, idEstado: 25, nombre: 'Gran Roque' }],
      });
    });

    it('debe rechazar crear estado sin municipios o con municipios duplicados en el payload', async () => {
      await expect(
        service.crearEstado({ nombre: 'Nuevo', municipiosIniciales: ['   '] }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.crearEstado({ nombre: 'Nuevo', municipiosIniciales: ['Sucre', 'sucre'] }),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe lanzar ConflictException (409) al intentar eliminar un estado con dependencias', async () => {
      queryMock
        .mockResolvedValueOnce([{ id_estado: '14' }])
        .mockResolvedValueOnce([{ hitos: '2', rutas: '0', competencias: '1', guias: '0' }]);

      await expect(service.eliminarEstado(14)).rejects.toThrow(ConflictException);
      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('debe eliminar estado sin dependencias junto con parroquias vacías y municipios en transacción', async () => {
      queryMock
        .mockResolvedValueOnce([{ id_estado: '25' }])
        .mockResolvedValueOnce([{ hitos: '0', rutas: '0', competencias: '0', guias: '0' }]);
      managerQueryMock.mockResolvedValue([]);

      const res = await service.eliminarEstado(25);

      expect(transactionMock).toHaveBeenCalledOnce();
      expect(managerQueryMock).toHaveBeenCalledTimes(3);
      expect(res).toEqual({ mensaje: 'Estado eliminado correctamente.', id: 25 });
    });
  });

  describe('municipios', () => {
    it('debe retornar ocurrenciasNombre para evidenciar homonimia (REQ-01)', async () => {
      queryMock
        .mockResolvedValueOnce([{ total: '1' }])
        .mockResolvedValueOnce([
          {
            id_municipio: '145',
            id_estado: '14',
            nombre_estado: 'Mérida',
            nombre_municipio: 'Libertador',
            total_parroquias: '15',
            total_hitos: '9',
            ocurrencias_nombre: '4',
          },
        ]);

      const res = await service.listarMunicipios({ idEstado: 14, page: 1, limit: 100 });
      expect(res.data[0].ocurrenciasNombre).toBe(4);
    });

    it('debe bloquear eliminar el único municipio de un estado (RR-01)', async () => {
      queryMock
        .mockResolvedValueOnce([
          {
            id_municipio: '336',
            id_estado: '25',
            nombre_estado: 'Territorio Insular',
            nombre_municipio: 'Gran Roque',
            total_parroquias: '0',
            total_hitos: '0',
            ocurrencias_nombre: '1',
          },
        ])
        .mockResolvedValueOnce([{ total: '1' }]);

      await expect(service.eliminarMunicipio(336)).rejects.toThrow(ConflictException);
    });

    it('debe bloquear mover el único municipio de un estado a otro estado (RR-01)', async () => {
      queryMock
        .mockResolvedValueOnce([
          {
            id_municipio: '336',
            id_estado: '25',
            nombre_estado: 'Territorio Insular',
            nombre_municipio: 'Gran Roque',
            total_parroquias: '0',
            total_hitos: '0',
            ocurrencias_nombre: '1',
          },
        ])
        .mockResolvedValueOnce([{ id_estado: '14' }])
        .mockResolvedValueOnce([{ total: '1' }]);

      await expect(service.actualizarMunicipio(336, { idEstado: 14 })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('parroquias', () => {
    it('debe devolver resumenHitos por estado operativo en listarParroquias', async () => {
      queryMock
        .mockResolvedValueOnce([{ total: '1' }])
        .mockResolvedValueOnce([
          {
            id_parroquia: '512',
            id_municipio: '145',
            nombre_municipio: 'Libertador',
            id_estado: '14',
            nombre_estado: 'Mérida',
            nombre_parroquia: 'El Sagrario',
            total_hitos: '9',
            disponibles: '7',
            en_restauracion: '1',
            clausurados: '1',
            cerrados: '0',
            ocurrencias_nombre: '1',
          },
        ]);

      const res = await service.listarParroquias({ idMunicipio: 145, page: 1, limit: 10 });
      expect(res.data[0].resumenHitos).toEqual({
        total: 9,
        disponibles: 7,
        enRestauracion: 1,
        clausurados: 1,
        cerrados: 0,
      });
    });

    it('debe lanzar NotFoundException si se piden parroquias de un municipio inexistente', async () => {
      queryMock.mockResolvedValueOnce([]);
      await expect(service.listarParroquiasPorMunicipio(9999, {})).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe bloquear eliminar parroquia con hitos asociados (integridad territorial VA-03)', async () => {
      queryMock
        .mockResolvedValueOnce([{ id_parroquia: '512' }])
        .mockResolvedValueOnce([{ total: '3' }]);

      await expect(service.eliminarParroquia(512)).rejects.toThrow(ConflictException);
    });
  });
});
