import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import { MonitoreoInfraestructuraController } from '../controllers/monitoreo-infraestructura.controller.js';
import { ConsultarMonitoreoInfraestructuraDto } from '../dto/monitoreo-infraestructura.dto.js';
import { MonitoreoInfraestructuraService } from './monitoreo-infraestructura.service.js';

describe('REP-07', () => {
  const usuario = { id: 4, rol: Rol.ENTE_PUBLICO };

  it('habilita el endpoint exclusivamente para administrador y ente público', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, MonitoreoInfraestructuraController.prototype.consultar),
    ).toEqual([Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO]);
  });

  it.each([
    { inicio: '2026-02-30' },
    { fin: '2026-09-01T12:00:00' },
    { estado: 'resuelto' },
    { severidad: 'otro' },
    { idMunicipio: -1 },
  ])('rechaza un filtro inválido: %o', async (filtro) => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true });
    await expect(
      pipe.transform(filtro, { type: 'query', metatype: ConsultarMonitoreoInfraestructuraDto }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza fechas invertidas antes de consultar PostgreSQL', async () => {
    const query = vi.fn();
    const servicio = new MonitoreoInfraestructuraService({ query } as unknown as DataSource);
    await expect(
      servicio.consultar({ inicio: '2026-10-02', fin: '2026-10-01' }, usuario),
    ).rejects.toThrow(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });

  it('traduce la severidad física y conserva los filtros y el generador de la vista', async () => {
    const datos = {
      kpis: { totalReportes: 0, critica: 0, media: 0, baja: 0 },
      grupos: [],
      recurrencia: [],
    };
    const query = vi.fn().mockResolvedValue([datos]);
    const servicio = new MonitoreoInfraestructuraService({ query } as unknown as DataSource);
    const reporte = await servicio.consultar({ severidad: 'critica', idMunicipio: 2 }, usuario);
    expect(query).toHaveBeenCalledWith(expect.any(String), [null, null, null, 'crítico', 2]);
    expect(reporte).toMatchObject({
      ...datos,
      codigoReporte: 'REP-07',
      generador: { idActor: 4, rol: 'ente_publico' },
      filtros: { inicio: null, fin: null, estado: null, severidad: 'critica', idMunicipio: 2 },
    });
  });
});
