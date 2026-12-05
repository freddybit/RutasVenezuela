import 'reflect-metadata';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { AdministradoresService } from './administradores.service.js';

const cuenta = {
  id: 42,
  cedulaPasaporte: 'V-10',
  nombre: 'Ana',
  apellido: 'Soto',
  correo: 'ana@example.org',
};

function preparar() {
  const query = vi.fn();
  const transaction = vi.fn(async (...args: unknown[]) => {
    const ejecutar = args.at(-1) as (tx: { query: typeof query }) => Promise<unknown>;
    return ejecutar({ query });
  });
  const bd = { query, transaction, manager: { query } } as unknown as DataSource;
  return { servicio: new AdministradoresService(bd), query };
}

describe('AdministradoresService', () => {
  it('pagina, ordena y combina filtros de campos, sin traer la contraseña', async () => {
    const { servicio, query } = preparar();
    query.mockResolvedValueOnce([{ total: '12' }]).mockResolvedValueOnce([cuenta]);
    const pagina = await servicio.listar({
      page: 2,
      limit: 10,
      sortBy: 'nombre',
      order: 'DESC',
      q: 'Ana',
      nombre: ' ana ',
      correo: 'example.org',
    });
    expect(query.mock.calls[1][0]).toContain('ORDER BY nombre DESC, id_administrador ASC');
    expect(query.mock.calls[1][0]).not.toContain('contrasena');
    expect(query.mock.calls[1][1]).toEqual(['Ana', '', 'ana', '', 'example.org', 10, 10]);
    expect(pagina.meta).toMatchObject({ total: 12, totalPages: 2, page: 2 });
  });

  it('crea con la función SQL y devuelve la ficha pública', async () => {
    const { servicio, query } = preparar();
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: '42' }])
      .mockResolvedValueOnce([cuenta]);
    const { id, ...datos } = cuenta;
    expect(await servicio.crear({ ...datos, contrasena: 'acceso' })).toEqual(cuenta);
    expect(query.mock.calls[1][0]).toContain('fn_registrar_administrador');
    expect(query.mock.calls[2][1]).toEqual([id]);
  });

  it.each(['un guía', 'un comercio', 'un ente público'])(
    'rechaza el identificador de %s antes de crear el perfil',
    async (actor) => {
      const { servicio, query } = preparar();
      query.mockResolvedValueOnce([{ actor }]);
      await expect(servicio.crear({ ...cuenta, contrasena: 'clave' })).rejects.toThrow(actor);
      expect(query).toHaveBeenCalledTimes(1);
    },
  );

  it('explica la baja impedida por integridad referencial', async () => {
    const { servicio, query } = preparar();
    query.mockRejectedValueOnce({ driverError: { code: '23503' } });
    await expect(servicio.eliminar(2, 1)).rejects.toThrow(ConflictException);
  });

  it('mantiene los campos omitidos al editar', async () => {
    const { servicio, query } = preparar();
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([cuenta]);
    expect(await servicio.actualizar(42, { nombre: 'Ana' })).toEqual(cuenta);
    expect(query.mock.calls[0][1]).toEqual([42, 'Ana', null, null, null]);
  });

  it('traduce documento de visitante y cuenta inexistente', async () => {
    const { servicio, query } = preparar();
    query.mockResolvedValueOnce([]).mockRejectedValueOnce(
      Object.assign(new Error('[RR-69] La cedula ya corresponde a un visitante'), {
        code: 'P0001',
      }),
    );
    await expect(servicio.crear({ ...cuenta, contrasena: 'clave' })).rejects.toThrow(
      ConflictException,
    );
    query.mockResolvedValueOnce([]);
    await expect(servicio.obtener(24)).rejects.toThrow(NotFoundException);
  });

  it('impide la autoeliminación y conserva el orden objetivo/ejecutor para una baja ajena', async () => {
    const { servicio, query } = preparar();
    await expect(servicio.eliminar(42, 42)).rejects.toThrow(ConflictException);
    expect(query).not.toHaveBeenCalled();
    await servicio.eliminar(15, 42);
    expect(query).toHaveBeenCalledWith('CALL sp_eliminar_administrador($1,$2)', [15, 42]);
  });
});
