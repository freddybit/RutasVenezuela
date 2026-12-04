import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import { ExperienciasService } from './experiencias.service.js';

describe('ExperienciasService', () => {
  const queryMock = vi.fn();
  const managerQueryMock = vi.fn();
  const transactionMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  let service: ExperienciasService;

  beforeEach(() => {
    queryMock.mockReset();
    managerQueryMock.mockReset();
    transactionMock.mockReset();
    transactionMock.mockImplementation(
      async (cb: (m: { query: typeof managerQueryMock }) => unknown) =>
        cb({ query: managerQueryMock }),
    );
    service = new ExperienciasService(dataSourceMock);
  });

  function mockDetalleQueries(opts: {
    id?: number;
    estadoVigencia?: 'programada' | 'vigente' | 'vencida';
    idRuta?: number;
    idGuia?: number;
    idComercio?: number;
    cupo?: number;
    fechaActivacion?: string;
    fechaVencimiento?: string;
    hitos?: { id: number; nombre: string }[];
    totalCredenciales?: number;
  } = {}) {
    const id = opts.id ?? 1;
    const hitos = opts.hitos ?? [{ id: 1, nombre: 'Plaza Bolívar' }];
    queryMock
      .mockResolvedValueOnce([
        {
          id_experiencia_turistica: String(id),
          titulo: 'Caracas Bolivariana',
          descripcion: 'Recorrido con almuerzo',
          fecha_activacion: opts.fechaActivacion ?? '2026-01-15T00:00:00.000Z',
          fecha_vencimiento: opts.fechaVencimiento ?? '2026-12-31T23:59:00.000Z',
          estado_vigencia: opts.estadoVigencia ?? 'vigente',
          precio_total: '45.00',
          cupo_maximo_por_grupo: String(opts.cupo ?? 15),
          porcentaje_descuento: '10.00',
          codigo_promocional: 'BOLIVAR10',
          id_ruta_turistica: String(opts.idRuta ?? 1),
          nombre_recorrido: 'Ruta Bolivariana',
          estado_ruta: 'activa',
          duracion_ruta: '3.0',
          nivel_dificultad: 'baja',
          id_municipio: '12',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          id_guia: String(opts.idGuia ?? 1),
          guia_rtn: 'RTN-10037',
          guia_codigo_licencia: 'LIC-GT-2017-001',
          guia_acreditacion: 'Guía nacional INATUR',
          guia_tarifa_horaria: '15.00',
          adscrito_en_sirve: true,
          id_comercio: String(opts.idComercio ?? 1),
          comercio_rif: 'J-40101371-1',
          comercio_razon_social: 'El Techo de la Plaza C.A.',
          comercio_categoria: 'restaurante',
          comercio_aforo: '80',
          total_hitos: String(hitos.length),
          total_credenciales: String(opts.totalCredenciales ?? 0),
          credenciales_emitidas: '0',
          credenciales_canjeadas: '0',
          max_beneficiarios_credencial: '0',
        },
      ])
      .mockResolvedValueOnce(
        hitos.map((h, i) => ({
          id_hito: String(h.id),
          nombre_hito: h.nombre,
          estado_operativo: 'disponible',
          nombre_parroquia: 'Catedral',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          pertenece_a_ruta: true,
          orden_en_ruta: String(i + 1),
        })),
      );
  }

  function mockCoherenciaValida(hitosIds: number[] = [1, 2]) {
    managerQueryMock
      .mockResolvedValueOnce([{ id_ruta_turistica: '1', estado_ruta: 'activa', id_visitante_creador: null }])
      .mockResolvedValueOnce([{ id_guia: '1' }])
      .mockResolvedValueOnce([{ id_comercio: '1' }])
      .mockResolvedValueOnce([{ id_sirve: '1' }])
      .mockResolvedValueOnce(
        hitosIds.map((hId) => ({
          id_hito: String(hId),
          estado_operativo: 'disponible',
          en_ruta: true,
        })),
      );
  }

  it('debe listar experiencias paginadas con hitos resumidos y sin cuentaBancaria', async () => {
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([
        {
          id_experiencia_turistica: '1',
          titulo: 'Caracas Bolivariana',
          descripcion: 'Tour completo',
          fecha_activacion: '2026-01-15T00:00:00.000Z',
          fecha_vencimiento: '2026-12-31T23:59:00.000Z',
          estado_vigencia: 'vigente',
          precio_total: '45.00',
          cupo_maximo_por_grupo: '15',
          porcentaje_descuento: '10.00',
          codigo_promocional: 'BOLIVAR10',
          id_ruta_turistica: '1',
          nombre_recorrido: 'Ruta Bolivariana',
          id_municipio: '12',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          id_guia: '1',
          guia_rtn: 'RTN-10037',
          guia_acreditacion: 'Guía nacional',
          id_comercio: '1',
          comercio_razon_social: 'El Techo C.A.',
          total_hitos: '2',
          total_credenciales: '1',
        },
      ])
      .mockResolvedValueOnce([
        { id_experiencia_turistica: '1', id_hito: '1', nombre_hito: 'Plaza Bolívar' },
        { id_experiencia_turistica: '1', id_hito: '2', nombre_hito: 'Casa Natal' },
      ]);

    const res = await service.listarExperiencias(
      { page: 1, limit: 10, vigencia: 'vigente', sortBy: 'fechaActivacion', order: 'DESC' },
      { id: 1, rol: Rol.VISITANTE },
    );

    expect(res.meta.total).toBe(1);
    expect(res.data).toHaveLength(1);
    expect(res.data[0].precioTotal).toBe(45);
    expect(res.data[0].hitosResumen).toHaveLength(2);
    expect((res.data[0] as unknown as Record<string, unknown>)['cuentaBancaria']).toBeUndefined();
  });

  it('debe consultar promociones vigentes en tiempo real (REQ-29) filtrando por ruta e hito', async () => {
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([
        {
          id_experiencia_turistica: '1',
          titulo: 'Promo en curso',
          descripcion: null,
          fecha_activacion: '2026-01-15T00:00:00.000Z',
          fecha_vencimiento: '2026-12-31T23:59:00.000Z',
          estado_vigencia: 'vigente',
          precio_total: '30.00',
          cupo_maximo_por_grupo: '10',
          porcentaje_descuento: '15.00',
          codigo_promocional: 'RUTA15',
          id_ruta_turistica: '1',
          nombre_recorrido: 'Ruta 1',
          id_municipio: '12',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          id_guia: '1',
          guia_rtn: 'RTN-1',
          guia_acreditacion: 'Guía',
          id_comercio: '1',
          comercio_razon_social: 'Comercio',
          total_hitos: '1',
          total_credenciales: '0',
        },
      ])
      .mockResolvedValueOnce([
        { id_experiencia_turistica: '1', id_hito: '1', nombre_hito: 'Plaza Bolívar' },
      ]);

    const res = await service.listarPromocionesVigentes(
      { page: 1, limit: 10, idRuta: 1, idHito: 1, codigoPromocional: 'ruta15' },
      { id: 1, rol: Rol.COMERCIO },
    );

    expect(res.data).toHaveLength(1);
    expect(res.data[0].codigoPromocional).toBe('RUTA15');
    const [, paramsSql] = queryMock.mock.calls[0] as [string, unknown[]];
    expect(paramsSql).toContain(1);
    expect(paramsSql).toContain('RUTA15');
  });

  it('debe crear experiencia transaccional auto-asignando comercio titular y normalizando código', async () => {
    mockCoherenciaValida([1, 2]);
    managerQueryMock
      .mockResolvedValueOnce([]) // sin duplicado
      .mockResolvedValueOnce([{ id_experiencia_turistica: '21' }]) // INSERT experiencia
      .mockResolvedValueOnce([]) // INSERT incluye 1
      .mockResolvedValueOnce([]); // INSERT incluye 2
    mockDetalleQueries({ id: 21 });

    const res = await service.crearExperiencia(
      {
        titulo: 'Tour Cacao',
        fechaActivacion: '2026-12-10',
        fechaVencimiento: '2026-12-31',
        precioTotal: 50,
        cupoMaximoPorGrupo: 10,
        porcentajeDescuento: 15,
        codigoPromocional: 'cacao15',
        idRutaTuristica: 1,
        idGuia: 1,
        hitosIds: [1, 2, 1],
      },
      { id: 1, rol: Rol.COMERCIO },
    );

    expect(res.id).toBe(21);
    const insertCall = managerQueryMock.mock.calls[6] as [string, unknown[]];
    expect(insertCall[1][7]).toBe('CACAO15');
    expect(insertCall[1][10]).toBe(1); // idComercio = usuario.id
  });

  it('debe rechazar con 403 si comercio o guia intenta crear experiencia a nombre de otro actor', async () => {
    await expect(
      service.crearExperiencia(
        {
          titulo: 'Tour',
          fechaActivacion: '2026-12-10',
          fechaVencimiento: '2026-12-20',
          precioTotal: 25,
          cupoMaximoPorGrupo: 5,
          porcentajeDescuento: 0,
          idRutaTuristica: 1,
          idGuia: 1,
          idComercio: 99,
          hitosIds: [1],
        },
        { id: 1, rol: Rol.COMERCIO },
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.crearExperiencia(
        {
          titulo: 'Tour',
          fechaActivacion: '2026-12-10',
          fechaVencimiento: '2026-12-20',
          precioTotal: 25,
          cupoMaximoPorGrupo: 5,
          porcentajeDescuento: 0,
          idRutaTuristica: 1,
          idGuia: 99,
          idComercio: 1,
          hitosIds: [1],
        },
        { id: 1, rol: Rol.GUIA },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe validar coherencia estricta D-32: ruta fija activa, guía en sirve e hitos en conforma', async () => {
    // Caso ruta dinámica
    managerQueryMock.mockResolvedValueOnce([
      { id_ruta_turistica: '13', estado_ruta: 'activa', id_visitante_creador: '1' },
    ]);
    await expect(
      service.crearExperiencia(
        {
          titulo: 'Tour inválido',
          fechaActivacion: '2026-12-10',
          fechaVencimiento: '2026-12-20',
          precioTotal: 25,
          cupoMaximoPorGrupo: 5,
          porcentajeDescuento: 0,
          idRutaTuristica: 13,
          idGuia: 1,
          idComercio: 1,
          hitosIds: [1],
        },
        { id: 1, rol: Rol.ADMINISTRADOR },
      ),
    ).rejects.toThrow(BadRequestException);

    // Caso guía no adscrito en sirve
    managerQueryMock
      .mockResolvedValueOnce([{ id_ruta_turistica: '1', estado_ruta: 'activa', id_visitante_creador: null }])
      .mockResolvedValueOnce([{ id_guia: '1' }])
      .mockResolvedValueOnce([{ id_comercio: '1' }])
      .mockResolvedValueOnce([]); // sin sirve
    await expect(
      service.crearExperiencia(
        {
          titulo: 'Tour sin sirve',
          fechaActivacion: '2026-12-10',
          fechaVencimiento: '2026-12-20',
          precioTotal: 25,
          cupoMaximoPorGrupo: 5,
          porcentajeDescuento: 0,
          idRutaTuristica: 1,
          idGuia: 1,
          idComercio: 1,
          hitosIds: [1],
        },
        { id: 1, rol: Rol.ADMINISTRADOR },
      ),
    ).rejects.toThrow(BadRequestException);

    // Caso hito fuera de conforma
    managerQueryMock
      .mockResolvedValueOnce([{ id_ruta_turistica: '1', estado_ruta: 'activa', id_visitante_creador: null }])
      .mockResolvedValueOnce([{ id_guia: '1' }])
      .mockResolvedValueOnce([{ id_comercio: '1' }])
      .mockResolvedValueOnce([{ id_sirve: '1' }])
      .mockResolvedValueOnce([{ id_hito: '9', estado_operativo: 'disponible', en_ruta: false }]);
    await expect(
      service.crearExperiencia(
        {
          titulo: 'Tour fuera de conforma',
          fechaActivacion: '2026-12-10',
          fechaVencimiento: '2026-12-20',
          precioTotal: 25,
          cupoMaximoPorGrupo: 5,
          porcentajeDescuento: 0,
          idRutaTuristica: 1,
          idGuia: 1,
          idComercio: 1,
          hitosIds: [9],
        },
        { id: 1, rol: Rol.ADMINISTRADOR },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe rechazar con 409 Conflict al crear experiencia con título y fechaActivacion duplicados', async () => {
    mockCoherenciaValida([1]);
    managerQueryMock.mockResolvedValueOnce([{ id_experiencia_turistica: '1' }]);

    await expect(
      service.crearExperiencia(
        {
          titulo: 'Caracas Bolivariana',
          fechaActivacion: '2026-01-15',
          fechaVencimiento: '2026-12-31',
          precioTotal: 45,
          cupoMaximoPorGrupo: 15,
          porcentajeDescuento: 10,
          idRutaTuristica: 1,
          idGuia: 1,
          idComercio: 1,
          hitosIds: [1],
        },
        { id: 1, rol: Rol.ADMINISTRADOR },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('debe proteger cupo, fechas y responsables al actualizar cuando existen credenciales (RR-35/RR-37)', async () => {
    mockDetalleQueries({ id: 1, idGuia: 1, idComercio: 1, cupo: 10 });
    mockCoherenciaValida([1]);
    managerQueryMock.mockResolvedValueOnce([
      {
        total_activas: '2',
        max_beneficiarios: '6',
        min_fecha: '2026-05-10T00:00:00.000Z',
        max_fecha: '2026-08-20T00:00:00.000Z',
      },
    ]);

    await expect(
      service.actualizarExperiencia(1, { cupoMaximoPorGrupo: 4 }, { id: 1, rol: Rol.ADMINISTRADOR }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe finalizar vigencia anticipadamente y bloquear si hay credenciales emitidas futuras', async () => {
    mockDetalleQueries({ id: 1, estadoVigencia: 'vigente', idComercio: 1 });
    queryMock.mockResolvedValueOnce([{ total: '2' }]);

    await expect(service.finalizarExperiencia(1, { id: 1, rol: Rol.COMERCIO })).rejects.toThrow(
      ConflictException,
    );

    mockDetalleQueries({ id: 1, estadoVigencia: 'vigente', idComercio: 1 });
    queryMock.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);
    mockDetalleQueries({ id: 1, estadoVigencia: 'vencida', idComercio: 1 });

    const finalizada = await service.finalizarExperiencia(1, { id: 1, rol: Rol.COMERCIO });
    expect(finalizada.estadoVigencia).toBe('vencida');
  });

  it('debe bloquear DELETE con 409 si tiene credenciales y eliminar en transacción si está libre', async () => {
    mockDetalleQueries({ id: 1, idGuia: 1 });
    queryMock.mockResolvedValueOnce([{ total: '3' }]);

    await expect(service.eliminarExperiencia(1, { id: 1, rol: Rol.GUIA })).rejects.toThrow(
      ConflictException,
    );

    mockDetalleQueries({ id: 1, idGuia: 1 });
    queryMock.mockResolvedValueOnce([{ total: '0' }]);
    managerQueryMock.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const eliminada = await service.eliminarExperiencia(1, { id: 1, rol: Rol.GUIA });
    expect(eliminada).toEqual({
      mensaje: 'Experiencia turística eliminada correctamente.',
      id: 1,
    });
    expect(managerQueryMock).toHaveBeenCalledTimes(2);
  });

  it('debe lanzar NotFoundException si la experiencia no existe', async () => {
    queryMock.mockResolvedValueOnce([]);
    await expect(service.obtenerDetalle(999)).rejects.toThrow(NotFoundException);
  });

  it('debe aplicar filtro competencia=mia solo para ente_publico y rechazarlo en otros roles', async () => {
    await expect(
      service.listarExperiencias(
        { page: 1, limit: 10, competencia: 'mia' },
        { id: 1, rol: Rol.VISITANTE },
      ),
    ).rejects.toThrow(BadRequestException);

    queryMock.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);

    const res = await service.listarExperiencias(
      { page: 1, limit: 10, competencia: 'mia' },
      { id: 3, rol: Rol.ENTE_PUBLICO },
    );

    expect(res.data).toEqual([]);
    const [countSql, countParams] = queryMock.mock.calls[0] as [string, unknown[]];
    expect(countSql).toContain('competencia');
    expect(countParams).toContain(3);
  });
});
