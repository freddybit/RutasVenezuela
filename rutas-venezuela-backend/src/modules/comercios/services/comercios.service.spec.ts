import { ConflictException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { UbicacionesService } from '../../hitos/services/ubicaciones.service.js';
import type { HorariosService } from '../../territorio/services/horarios.service.js';
import { ComerciosService } from './comercios.service.js';

describe('ComerciosService', () => {
  const queryMock = vi.fn();
  const managerQueryMock = vi.fn();
  const transactionMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  const horariosServiceMock = {
    obtenerOCrear: vi.fn(),
  } as unknown as HorariosService;

  const ubicacionesServiceMock = {
    obtenerOCrear: vi.fn(),
  } as unknown as UbicacionesService;

  let service: ComerciosService;

  beforeEach(() => {
    queryMock.mockReset();
    managerQueryMock.mockReset();
    transactionMock.mockReset();
    vi.clearAllMocks();
    transactionMock.mockImplementation(async (cb: (m: { query: typeof managerQueryMock }) => unknown) =>
      cb({ query: managerQueryMock }),
    );
    service = new ComerciosService(
      dataSourceMock,
      horariosServiceMock,
      ubicacionesServiceMock,
    );
  });

  function mockDetalleComercio(opts: {
    id?: number;
    idPerfil?: number;
    incluirCuenta?: boolean;
    conteos?: { exp?: number; cred?: number; rep?: number };
  } = {}) {
    const id = opts.id ?? 1;
    const idPerfil = opts.idPerfil ?? 41;
    const conteos = opts.conteos ?? { exp: 0, cred: 0, rep: 0 };

    queryMock
      .mockResolvedValueOnce([
        {
          id_comercio: String(id),
          id_perfil: String(idPerfil),
          rif: 'J-40101371-1',
          razon_social: 'Restaurant El Techo C.A.',
          categoria_comercial: 'restaurante',
          aforo: '80',
          permiso_sanitario: 'PS-2026-0001',
          ...(opts.incluirCuenta ? { cuenta_bancaria: '01020001000000007919' } : {}),
          id_ubicacion_geografica: '21',
          latitud: '10.506200',
          longitud: '-66.914500',
          elevacion_sobre_nivel_mar: '925.50',
          altura_dentro_estructura: '0.00',
          total_horarios: '1',
        },
      ])
      .mockResolvedValueOnce([
        {
          id_comercio: String(id),
          id_horario: '3',
          dia_semana: 'lunes',
          hora_apertura: '09:00:00',
          hora_cierre: '17:00:00',
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          total_experiencias: String(conteos.exp ?? 0),
          total_credenciales: String(conteos.cred ?? 0),
          total_reportes: String(conteos.rep ?? 0),
        },
      ]);
  }

  it('debe ocultar cuentaBancaria en listarComercios y obtenerComercio para terceros', async () => {
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([
        {
          id_comercio: '1',
          id_perfil: '41',
          rif: 'J-40101371-1',
          razon_social: 'Restaurant El Techo C.A.',
          categoria_comercial: 'restaurante',
          aforo: '80',
          permiso_sanitario: 'PS-2026-0001',
          id_ubicacion_geografica: '21',
          latitud: '10.506200',
          longitud: '-66.914500',
          elevacion_sobre_nivel_mar: '925.50',
          altura_dentro_estructura: '0.00',
          total_horarios: '1',
        },
      ])
      .mockResolvedValueOnce([
        {
          id_comercio: '1',
          id_horario: '3',
          dia_semana: 'lunes',
          hora_apertura: '09:00:00',
          hora_cierre: '17:00:00',
        },
      ]);

    const listado = await service.listarComercios(
      { page: 1, limit: 10, order: 'ASC' },
      { id: 1, rol: Rol.VISITANTE },
    );
    expect(listado.data[0].cuentaBancaria).toBeUndefined();
    expect(listado.data[0].horarios[0].horaApertura).toBe('09:00');

    mockDetalleComercio({ id: 1, incluirCuenta: false });
    const detalleOtroComercio = await service.obtenerComercio(1, { id: 2, rol: Rol.COMERCIO });
    expect(detalleOtroComercio.cuentaBancaria).toBeUndefined();
  });

  it('debe exponer cuentaBancaria en obtenerMiComercio', async () => {
    mockDetalleComercio({ id: 1, incluirCuenta: true });
    const miComercio = await service.obtenerMiComercio(1);
    expect(miComercio.cuentaBancaria).toBe('01020001000000007919');
    expect(miComercio.resumen.totalHorarios).toBe(1);
  });

  it('debe crear comercio reutilizando UbicacionesService.obtenerOCrear y HorariosService.obtenerOCrear', async () => {
    vi.mocked(ubicacionesServiceMock.obtenerOCrear).mockResolvedValueOnce({
      ubicacion: {
        id: 21,
        latitud: 10.5,
        longitud: -66.9,
        elevacionSobreNivelMar: 920,
        alturaDentroEstructura: 0,
        usos: { hitos: 0, comercios: 1, paradas: 0, total: 1 },
      },
      creada: true,
    });
    vi.mocked(horariosServiceMock.obtenerOCrear).mockResolvedValueOnce({
      horario: {
        id: 3,
        diaSemana: 'lunes',
        horaApertura: '09:00',
        horaCierre: '17:00',
        usos: { hitos: 0, comercios: 1, paradas: 0, total: 1 },
      },
      creado: false,
    });

    managerQueryMock
      .mockResolvedValueOnce([{ id_perfil: '98' }])
      .mockResolvedValueOnce([{ id_comercio: '21' }])
      .mockResolvedValueOnce([]);

    mockDetalleComercio({ id: 21, idPerfil: 98, incluirCuenta: true });

    const creado = await service.crearComercio({
      rif: 'j-40999999-1',
      razonSocial: 'Café Nuevo C.A.',
      categoriaComercial: 'Cafetería',
      aforo: 35,
      permisoSanitario: 'PS-2026-0099',
      cuentaBancaria: '01020001000000007919',
      contrasena: '  clave.comercio  ',
      ubicacion: {
        latitud: 10.5,
        longitud: -66.9,
        elevacionSobreNivelMar: 920,
        alturaDentroEstructura: 0,
      },
      horarios: [
        { diaSemana: 'lunes', horaApertura: '09:00', horaCierre: '17:00' },
        { diaSemana: 'lunes', horaApertura: '09:00', horaCierre: '17:00' },
      ],
    });

    expect(ubicacionesServiceMock.obtenerOCrear).toHaveBeenCalledTimes(1);
    expect(horariosServiceMock.obtenerOCrear).toHaveBeenCalledTimes(1);
    expect(managerQueryMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('INSERT INTO perfil'),
      ['  clave.comercio  '],
    );
    expect(creado.id).toBe(21);
  });

  it('debe traducir uq_comercio_razon_social (23505) a ConflictException (409)', async () => {
    vi.mocked(ubicacionesServiceMock.obtenerOCrear).mockResolvedValueOnce({
      ubicacion: {
        id: 21,
        latitud: 10.5,
        longitud: -66.9,
        elevacionSobreNivelMar: 920,
        alturaDentroEstructura: 0,
        usos: { hitos: 0, comercios: 1, paradas: 0, total: 1 },
      },
      creada: false,
    });
    managerQueryMock
      .mockResolvedValueOnce([{ id_perfil: '98' }])
      .mockRejectedValueOnce({
        driverError: { code: '23505', constraint: 'uq_comercio_razon_social' },
      });

    await expect(
      service.crearComercio({
        rif: 'J-40999999-2',
        razonSocial: 'Restaurant El Techo de la Plaza C.A.',
        categoriaComercial: 'restaurante',
        aforo: 20,
        permisoSanitario: 'PS-1',
        cuentaBancaria: '01020001000000007919',
        contrasena: '123',
        ubicacion: {
          latitud: 10.5,
          longitud: -66.9,
          elevacionSobreNivelMar: 920,
          alturaDentroEstructura: 0,
        },
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe bloquear eliminación con 409 si hay experiencias, credenciales o reportes', async () => {
    mockDetalleComercio({ id: 1, incluirCuenta: true, conteos: { exp: 0, cred: 3, rep: 0 } });
    await expect(service.eliminarComercio(1)).rejects.toThrow(ConflictException);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it('debe eliminar comercio y perfil en transacción cuando no tiene dependencias', async () => {
    mockDetalleComercio({ id: 1, idPerfil: 41, incluirCuenta: true, conteos: { exp: 0, cred: 0, rep: 0 } });
    managerQueryMock.mockResolvedValue([]);

    const res = await service.eliminarComercio(1);
    expect(res.id).toBe(1);
    expect(managerQueryMock).toHaveBeenNthCalledWith(1, 'DELETE FROM comercio WHERE id_comercio = $1', [1]);
    expect(managerQueryMock).toHaveBeenNthCalledWith(2, 'DELETE FROM perfil WHERE id_perfil = $1', [41]);
  });
});
