import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import type { ReportesCoberturaService } from '../services/reportes-cobertura.service.js';
import { ReportesCoberturaController } from './reportes-cobertura.controller.js';

describe('ReportesCoberturaController', () => {
  const serviceMock = {
    generarReporteCoberturaTerritorial: vi.fn(),
    generarReporteCoberturaRa: vi.fn(),
    generarReporteHistorialVisitante: vi.fn(),
  } as unknown as ReportesCoberturaService;

  let controller: ReportesCoberturaController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new ReportesCoberturaController(serviceMock);
  });

  it('debe configurar roles permitidos para REP-04, REP-05 y REP-06', () => {
    const rolesDe = (metodo: keyof ReportesCoberturaController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(ReportesCoberturaController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('generarReporteCoberturaTerritorial')).toEqual([
      Rol.ADMINISTRADOR,
      Rol.ENTE_PUBLICO,
    ]);
    expect(rolesDe('generarReporteCoberturaRa')).toEqual([
      Rol.ADMINISTRADOR,
      Rol.ENTE_PUBLICO,
    ]);
    expect(rolesDe('generarReporteHistorialVisitante')).toEqual([
      Rol.VISITANTE,
      Rol.ADMINISTRADOR,
    ]);
  });

  it('debe exigir usuario autenticado y delegar los reportes REP-04, REP-05 y REP-06', async () => {
    expect(() =>
      controller.generarReporteCoberturaTerritorial({}, {} as RequestConUsuario),
    ).toThrow(UnauthorizedException);
    expect(() =>
      controller.generarReporteCoberturaRa({}, {} as RequestConUsuario),
    ).toThrow(UnauthorizedException);
    expect(() =>
      controller.generarReporteHistorialVisitante({}, {} as RequestConUsuario),
    ).toThrow(UnauthorizedException);

    const reqEnte = { usuario: { id: 3, rol: Rol.ENTE_PUBLICO } } as RequestConUsuario;
    await controller.generarReporteCoberturaTerritorial({ idEstado: 1 }, reqEnte);
    expect(serviceMock.generarReporteCoberturaTerritorial).toHaveBeenCalledWith(
      { idEstado: 1 },
      { id: 3, rol: Rol.ENTE_PUBLICO },
    );

    await controller.generarReporteCoberturaRa({ soloSinAnclajes: 'true' }, reqEnte);
    expect(serviceMock.generarReporteCoberturaRa).toHaveBeenCalledWith(
      { soloSinAnclajes: 'true' },
      { id: 3, rol: Rol.ENTE_PUBLICO },
    );

    const reqVisitante = { usuario: { id: 7, rol: Rol.VISITANTE } } as RequestConUsuario;
    await controller.generarReporteHistorialVisitante({ desde: '2026-01-01' }, reqVisitante);
    expect(serviceMock.generarReporteHistorialVisitante).toHaveBeenCalledWith(
      { desde: '2026-01-01' },
      { id: 7, rol: Rol.VISITANTE },
    );
  });
});
