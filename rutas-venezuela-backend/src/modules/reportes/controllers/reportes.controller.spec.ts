import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import type { ReportesService } from '../services/reportes.service.js';
import { ReportesController } from './reportes.controller.js';

describe('ReportesController', () => {
  const reportesServiceMock = {
    generarReporteExpediente: vi.fn(),
    generarReporteCoberturaRutas: vi.fn(),
    generarReporteAfluenciaHitos: vi.fn(),
  } as unknown as ReportesService;

  let controller: ReportesController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new ReportesController(reportesServiceMock);
  });

  it('debe configurar roles permitidos para REP-01, REP-02 y REP-03', () => {
    const rolesDe = (metodo: keyof ReportesController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(ReportesController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('generarReporteExpediente')).toEqual([Rol.VISITANTE, Rol.ADMINISTRADOR]);
    expect(rolesDe('generarReporteCoberturaRutas')).toEqual([
      Rol.VISITANTE,
      Rol.GUIA,
      Rol.ADMINISTRADOR,
      Rol.ENTE_PUBLICO,
    ]);
    expect(rolesDe('generarReporteAfluenciaHitos')).toEqual([
      Rol.ENTE_PUBLICO,
      Rol.ADMINISTRADOR,
    ]);
  });

  it('debe exigir usuario autenticado y delegar reporte REP-01', async () => {
    expect(() =>
      controller.generarReporteExpediente({}, {} as RequestConUsuario),
    ).toThrow(UnauthorizedException);

    const req = { usuario: { id: 1, rol: Rol.VISITANTE } } as RequestConUsuario;
    await controller.generarReporteExpediente({}, req);
    expect(reportesServiceMock.generarReporteExpediente).toHaveBeenCalledWith(
      {},
      { id: 1, rol: Rol.VISITANTE },
    );
  });
});
