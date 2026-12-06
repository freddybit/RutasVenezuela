import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import { CredencialesService } from './credenciales.service.js';

describe('CredencialesService', () => {
  const queryMock = vi.fn();
  const transactionMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  let service: CredencialesService;

  beforeEach(() => {
    queryMock.mockReset();
    transactionMock.mockReset();
    service = new CredencialesService(dataSourceMock);
  });

  it('debe validar regla XOR [RR-31] al emitir credencial sin destino o con ambos destinos', async () => {
    await expect(
      service.emitirCredencial(
        {
          idHito: 1,
          idExperienciaTuristica: 2,
          fechaCredencial: '2026-12-10',
          horaCredencial: '10:00',
          cantidadBeneficiarios: 1,
          montoAbonado: 15,
        },
        { id: 1, rol: Rol.VISITANTE },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe generar código único CRED-YYYY-NNNN al emitir credencial digital', async () => {
    transactionMock.mockImplementation(async (cb: (mgr: unknown) => Promise<number>) =>
      cb({
        query: vi
          .fn()
          .mockResolvedValueOnce([{ id: '25' }])
          .mockResolvedValueOnce([]),
      }),
    );

    queryMock.mockResolvedValueOnce([
      {
        id_credencial_digital: '25',
        codigo_credencial: 'CRED-2026-0025',
        fecha_credencial: '2026-12-10T00:00:00.000Z',
        hora_credencial: '10:00:00',
        monto_abonado: '20.00',
        cantidad_beneficiarios: '2',
        estado_pase: 'emitido',
        id_visitante: '1',
        nombre_visitante: 'Carlos Pérez',
        cedula_pasaporte: 'V-18456723',
        id_hito: '2',
        nombre_hito: 'Teleférico Warairarepano',
        id_experiencia_turistica: null,
        titulo_experiencia: null,
        codigo_promocional: null,
        id_perfil_valida: null,
        validador_nombre: null,
        fecha_hora_canje: null,
      },
    ]);

    const res = await service.emitirCredencial(
      {
        idHito: 2,
        fechaCredencial: '2026-12-10',
        horaCredencial: '10:00',
        cantidadBeneficiarios: 2,
        montoAbonado: 20,
      },
      { id: 1, rol: Rol.VISITANTE },
    );

    expect(res.codigoCredencial).toBe('CRED-2026-0025');
    expect(res.estadoPase).toBe('emitido');
    expect(res.tipoDestino).toBe('hito');
  });

  it('debe impedir cancelar credenciales ajenas o ya canjeadas', async () => {
    queryMock.mockResolvedValueOnce([
      {
        id_credencial_digital: '3',
        codigo_credencial: 'CRED-2026-0003',
        fecha_credencial: '2026-12-10T00:00:00.000Z',
        hora_credencial: '10:00:00',
        monto_abonado: '10.00',
        cantidad_beneficiarios: '1',
        estado_pase: 'emitido',
        id_visitante: '99',
        nombre_visitante: 'Otro Visitante',
        cedula_pasaporte: 'V-99999999',
        id_hito: '2',
        nombre_hito: 'Hito',
        id_experiencia_turistica: null,
        titulo_experiencia: null,
        codigo_promocional: null,
        id_perfil_valida: null,
        validador_nombre: null,
        fecha_hora_canje: null,
      },
    ]);

    await expect(service.cancelarCredencial(3, { id: 1, rol: Rol.VISITANTE })).rejects.toThrow(
      ForbiddenException,
    );

    queryMock.mockResolvedValueOnce([
      {
        id_credencial_digital: '4',
        codigo_credencial: 'CRED-2026-0004',
        fecha_credencial: '2026-12-10T00:00:00.000Z',
        hora_credencial: '10:00:00',
        monto_abonado: '10.00',
        cantidad_beneficiarios: '1',
        estado_pase: 'canjeado',
        id_visitante: '1',
        nombre_visitante: 'Carlos Pérez',
        cedula_pasaporte: 'V-18456723',
        id_hito: '2',
        nombre_hito: 'Hito',
        id_experiencia_turistica: null,
        titulo_experiencia: null,
        codigo_promocional: null,
        id_perfil_valida: '61',
        validador_nombre: 'Guía',
        fecha_hora_canje: '2026-12-10T10:15:00.000Z',
      },
    ]);

    await expect(service.cancelarCredencial(4, { id: 1, rol: Rol.VISITANTE })).rejects.toThrow(
      ConflictException,
    );
  });

  it('debe resolver id_perfil del guía al canjear y rechazar doble canje con 409', async () => {
    queryMock
      .mockResolvedValueOnce([{ id_perfil: '71' }])
      .mockResolvedValueOnce([{ id_credencial_digital: '8', estado_pase: 'emitido' }])
      .mockResolvedValueOnce([{ id_credencial_digital: '8' }])
      .mockResolvedValueOnce([
        {
          id_credencial_digital: '8',
          codigo_credencial: 'CRED-2026-0008',
          fecha_credencial: '2026-12-10T00:00:00.000Z',
          hora_credencial: '10:00:00',
          monto_abonado: '10.00',
          cantidad_beneficiarios: '1',
          estado_pase: 'canjeado',
          id_visitante: '1',
          nombre_visitante: 'Carlos Pérez',
          cedula_pasaporte: 'V-18456723',
          id_hito: '2',
          nombre_hito: 'Hito',
          id_experiencia_turistica: null,
          titulo_experiencia: null,
          codigo_promocional: null,
          id_perfil_valida: '71',
          validador_nombre: 'Guía Caracas (RTN-10037)',
          fecha_hora_canje: '2026-12-10T10:15:00.000Z',
        },
      ]);

    const res = await service.canjearPorCodigo(
      'CRED-2026-0008',
      { fechaHoraCanje: '2026-12-10T10:15:00' },
      { id: 1, rol: Rol.GUIA },
    );

    expect(res.estadoPase).toBe('canjeado');
    expect(res.idPerfilValida).toBe(71);

    queryMock
      .mockResolvedValueOnce([{ id_perfil: '71' }])
      .mockResolvedValueOnce([{ id_credencial_digital: '8', estado_pase: 'canjeado' }]);

    await expect(
      service.canjearPorCodigo('CRED-2026-0008', {}, { id: 1, rol: Rol.GUIA }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe permitir a guía/comercio cancelar credencial emitido de hito o experiencia propia y rechazar experiencia ajena', async () => {
    const filaBaseHito = {
      id_credencial_digital: '12',
      codigo_credencial: 'CRED-2026-0012',
      fecha_credencial: '2026-12-10T00:00:00.000Z',
      hora_credencial: '10:00:00',
      monto_abonado: '15.00',
      cantidad_beneficiarios: '1',
      estado_pase: 'emitido',
      id_visitante: '1',
      nombre_visitante: 'Carlos Pérez',
      cedula_pasaporte: 'V-18456723',
      id_hito: '2',
      nombre_hito: 'Teleférico Warairarepano',
      id_experiencia_turistica: null,
      titulo_experiencia: null,
      codigo_promocional: null,
      id_perfil_valida: null,
      validador_nombre: null,
      fecha_hora_canje: null,
    };

    queryMock
      .mockResolvedValueOnce([filaBaseHito])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...filaBaseHito, estado_pase: 'cancelado' }]);

    const canceladaHito = await service.cancelarCredencial(12, { id: 3, rol: Rol.GUIA });
    expect(canceladaHito.estadoPase).toBe('cancelado');

    const filaExpAjena = {
      ...filaBaseHito,
      id_credencial_digital: '13',
      id_hito: null,
      nombre_hito: null,
      id_experiencia_turistica: '5',
      titulo_experiencia: 'Tour Cacao',
    };
    queryMock
      .mockResolvedValueOnce([filaExpAjena])
      .mockResolvedValueOnce([{ id_guia: '9', id_comercio: '8' }]);

    await expect(service.cancelarCredencial(13, { id: 2, rol: Rol.COMERCIO })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('debe incluir credenciales de hitos (emitidas, canceladas y vencidas) en el historial de guía y comercio', async () => {
    queryMock
      .mockResolvedValueOnce([{ id_perfil: '71' }])
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([]);

    await service.listarCredenciales({}, { id: 3, rol: Rol.GUIA });

    const sqlCountGuia = String(queryMock.mock.calls[1][0]);
    expect(sqlCountGuia).toContain('cd.id_hito IS NOT NULL');
    expect(sqlCountGuia).toContain('et.id_guia');

    queryMock.mockReset();
    queryMock
      .mockResolvedValueOnce([{ id_perfil: '41' }])
      .mockResolvedValueOnce([{ total: '0' }])
      .mockResolvedValueOnce([]);

    await service.listarCredenciales({}, { id: 5, rol: Rol.COMERCIO });

    const sqlCountComercio = String(queryMock.mock.calls[1][0]);
    expect(sqlCountComercio).toContain('cd.id_hito IS NOT NULL');
    expect(sqlCountComercio).toContain('et.id_comercio');
  });
});
