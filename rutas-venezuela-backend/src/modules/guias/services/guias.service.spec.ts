import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GuiasService } from './guias.service.js';

describe('GuiasService', () => {
  const queryMock = vi.fn();
  const managerQueryMock = vi.fn();
  const transactionMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  let service: GuiasService;

  beforeEach(() => {
    queryMock.mockReset();
    managerQueryMock.mockReset();
    transactionMock.mockReset();
    transactionMock.mockImplementation(async (cb: (m: { query: typeof managerQueryMock }) => unknown) =>
      cb({ query: managerQueryMock }),
    );
    service = new GuiasService(dataSourceMock);
  });

  function mockDetalleGuia(opts: {
    id?: number;
    idPerfil?: number;
    municipiosIds?: number[];
    rutas?: { id: number; idMunicipio: number; estado?: string }[];
    conteos?: { exp?: number; cred?: number; rep?: number };
  } = {}) {
    const id = opts.id ?? 1;
    const idPerfil = opts.idPerfil ?? 21;
    const munIds = opts.municipiosIds ?? [12];
    const rutas = opts.rutas ?? [{ id: 1, idMunicipio: 12, estado: 'activa' }];
    const conteos = opts.conteos ?? { exp: 0, cred: 0, rep: 0 };

    queryMock
      .mockResolvedValueOnce([
        {
          id_guia: String(id),
          id_perfil: String(idPerfil),
          rtn: 'RTN-10037',
          codigo_licencia: 'LIC-GT-2017-001',
          acreditacion: 'Guía nacional - INATUR',
          anios_trayectoria: '12',
          tarifa_horaria: '15.00',
          total_rutas: String(rutas.length),
        },
      ])
      .mockResolvedValueOnce([{ id_guia: String(id), especialidad: 'historia' }])
      .mockResolvedValueOnce([{ id_guia: String(id), idioma: 'español' }])
      .mockResolvedValueOnce(
        munIds.map((mId) => ({
          id_guia: String(id),
          id_municipio: String(mId),
          nombre_municipio: 'Libertador',
          id_estado: '1',
          nombre_estado: 'Distrito Capital',
        })),
      )
      .mockResolvedValueOnce(
        rutas.map((r) => ({
          id_ruta_turistica: String(r.id),
          nombre_recorrido: `Ruta ${r.id}`,
          id_municipio: String(r.idMunicipio),
          nombre_municipio: r.idMunicipio === 12 ? 'Libertador' : 'Chacao',
          id_estado: '1',
          nombre_estado: 'Distrito Capital',
          duracion: '3.5',
          nivel_dificultad: 'moderada',
          estado_ruta: r.estado ?? 'activa',
        })),
      )
      .mockResolvedValueOnce([
        {
          total_experiencias: String(conteos.exp ?? 0),
          total_credenciales: String(conteos.cred ?? 0),
          total_reportes: String(conteos.rep ?? 0),
        },
      ]);
  }

  it('debe listar guías paginados con relaciones hidratadas en lote', async () => {
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([
        {
          id_guia: '1',
          id_perfil: '21',
          rtn: 'RTN-10037',
          codigo_licencia: 'LIC-GT-2017-001',
          acreditacion: 'Guía nacional',
          anios_trayectoria: '12',
          tarifa_horaria: '15.00',
          total_rutas: '2',
        },
      ])
      .mockResolvedValueOnce([{ id_guia: '1', especialidad: 'historia' }])
      .mockResolvedValueOnce([{ id_guia: '1', idioma: 'español' }])
      .mockResolvedValueOnce([
        {
          id_guia: '1',
          id_municipio: '12',
          nombre_municipio: 'Libertador',
          id_estado: '1',
          nombre_estado: 'Distrito Capital',
        },
      ]);

    const res = await service.listarGuias({ page: 1, limit: 10, sortBy: 'rtn', order: 'ASC' });
    expect(res.meta.total).toBe(1);
    expect(res.data[0].tarifaHoraria).toBe(15);
    expect(res.data[0].especialidades).toEqual(['historia']);
    expect(res.data[0].municipios).toHaveLength(1);
  });

  it('debe rechazar tarifaMin mayor que tarifaMax con BadRequestException', async () => {
    await expect(
      service.listarGuias({ page: 1, limit: 10, order: 'ASC', tarifaMin: 30, tarifaMax: 10 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe crear perfil, guía, especialidades normalizadas, idiomas, trabaja y sirve en transacción', async () => {
    managerQueryMock
      .mockResolvedValueOnce([{ id_municipio: '12' }])
      .mockResolvedValueOnce([
        {
          id_ruta_turistica: '1',
          id_municipio: '12',
          estado_ruta: 'activa',
          id_visitante_creador: null,
        },
      ])
      .mockResolvedValueOnce([{ id_perfil: '95' }])
      .mockResolvedValueOnce([{ id_guia: '21' }])
      .mockResolvedValue([]);

    mockDetalleGuia({ id: 21, idPerfil: 95 });

    const detalle = await service.crearGuia({
      rtn: 'RTN-20001',
      codigoLicencia: 'LIC-2026-021',
      acreditacion: 'Guía INATUR',
      aniosTrayectoria: 5,
      tarifaHoraria: 20,
      contrasena: '  clave.guia  ',
      especialidades: [' Historia ', 'historia'],
      idiomas: [' Español '],
      municipiosIds: [12],
      rutasIds: [1],
    });

    expect(managerQueryMock).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('INSERT INTO perfil'),
      ['  clave.guia  '],
    );
    expect(managerQueryMock).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO guia_especialidad'),
      [21, 'historia'],
    );
    expect(detalle.id).toBe(21);
    expect(detalle.rutasAsignadas[0].coincideConZona).toBe(true);
  });

  it('debe traducir uq_guia_clave (23505) a ConflictException (409)', async () => {
    managerQueryMock
      .mockResolvedValueOnce([{ id_perfil: '95' }])
      .mockRejectedValueOnce({
        driverError: { code: '23505', constraint: 'uq_guia_clave' },
      });

    await expect(
      service.crearGuia({
        rtn: 'RTN-10037',
        codigoLicencia: 'LIC-GT-2017-001',
        acreditacion: 'Guía',
        aniosTrayectoria: 1,
        tarifaHoraria: 10,
        contrasena: '123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe marcar coincideConZona = false cuando el municipio de la ruta difiere de trabaja', async () => {
    mockDetalleGuia({
      id: 1,
      municipiosIds: [12],
      rutas: [{ id: 2, idMunicipio: 19, estado: 'activa' }],
    });

    const detalle = await service.obtenerGuia(1);
    expect(detalle.rutasAsignadas[0].coincideConZona).toBe(false);
  });

  it('debe bloquear eliminación con 409 si tiene experiencias, credenciales o reportes', async () => {
    mockDetalleGuia({ id: 1, conteos: { exp: 2, cred: 0, rep: 1 } });

    await expect(service.eliminarGuia(1)).rejects.toThrow(ConflictException);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it('debe eliminar trabaja, sirve, guia y perfil en transacción cuando no hay dependencias', async () => {
    mockDetalleGuia({ id: 1, idPerfil: 21, conteos: { exp: 0, cred: 0, rep: 0 } });
    managerQueryMock.mockResolvedValue([]);

    const res = await service.eliminarGuia(1);
    expect(res.id).toBe(1);
    expect(managerQueryMock).toHaveBeenNthCalledWith(1, 'DELETE FROM trabaja WHERE id_guia = $1', [1]);
    expect(managerQueryMock).toHaveBeenNthCalledWith(2, 'DELETE FROM sirve WHERE id_guia = $1', [1]);
    expect(managerQueryMock).toHaveBeenNthCalledWith(3, 'DELETE FROM guia WHERE id_guia = $1', [1]);
    expect(managerQueryMock).toHaveBeenNthCalledWith(4, 'DELETE FROM perfil WHERE id_perfil = $1', [21]);
  });

  it('debe rechazar adscripción a ruta dinámica, inactiva o fuera de trabaja en sirve', async () => {
    managerQueryMock
      .mockResolvedValueOnce([
        { id_guia: '1', id_perfil: '21', acreditacion: 'G', anios_trayectoria: '5', tarifa_horaria: '10' },
      ])
      .mockResolvedValueOnce([{ id_municipio: '12' }])
      .mockResolvedValueOnce([
        { id_ruta_turistica: '99', id_municipio: '12', estado_ruta: 'activa', id_visitante_creador: '3' },
      ]);

    await expect(service.agregarRutaGuia(1, { idRuta: 99 })).rejects.toThrow(BadRequestException);

    managerQueryMock
      .mockResolvedValueOnce([
        { id_guia: '1', id_perfil: '21', acreditacion: 'G', anios_trayectoria: '5', tarifa_horaria: '10' },
      ])
      .mockResolvedValueOnce([{ id_municipio: '12' }])
      .mockResolvedValueOnce([
        { id_ruta_turistica: '10', id_municipio: '12', estado_ruta: 'inactiva', id_visitante_creador: null },
      ]);

    await expect(service.agregarRutaGuia(1, { idRuta: 10 })).rejects.toThrow(ConflictException);

    // Ruta en municipio 19 cuando el guía solo trabaja en municipio 12
    managerQueryMock
      .mockResolvedValueOnce([
        { id_guia: '1', id_perfil: '21', acreditacion: 'G', anios_trayectoria: '5', tarifa_horaria: '10' },
      ])
      .mockResolvedValueOnce([{ id_municipio: '12' }])
      .mockResolvedValueOnce([
        { id_ruta_turistica: '2', id_municipio: '19', estado_ruta: 'activa', id_visitante_creador: null },
      ]);

    await expect(service.agregarRutaGuia(1, { idRuta: 2 })).rejects.toThrow(BadRequestException);

    // Guía sin zonas en trabaja
    managerQueryMock
      .mockResolvedValueOnce([
        { id_guia: '1', id_perfil: '21', acreditacion: 'G', anios_trayectoria: '5', tarifa_horaria: '10' },
      ])
      .mockResolvedValueOnce([]);

    await expect(service.sincronizarRutasGuia(1, { rutasIds: [1] })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('debe bloquear con 409 el retiro de un municipio de trabaja que tiene rutas en sirve', async () => {
    managerQueryMock
      .mockResolvedValueOnce([
        { id_guia: '1', id_perfil: '21', acreditacion: 'G', anios_trayectoria: '5', tarifa_horaria: '10' },
      ])
      .mockResolvedValueOnce([{ id_municipio: '19' }])
      .mockResolvedValueOnce([{ id_municipio: '12' }, { id_municipio: '19' }])
      .mockResolvedValueOnce([{ nombre_recorrido: 'Ruta Bolivariana' }]);

    await expect(service.actualizarGuia(1, { municipiosIds: [19] })).rejects.toThrow(
      ConflictException,
    );
  });

  it('debe lanzar NotFoundException si el guía no existe al retirar ruta', async () => {
    queryMock.mockResolvedValueOnce([]);
    await expect(service.eliminarRutaGuia(999, 1)).rejects.toThrow(NotFoundException);
  });
});
