import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import { ImpactoPatrimonialController } from '../controllers/impacto-patrimonial.controller.js';
import { ConsultarImpactoPatrimonialDto } from '../dto/impacto-patrimonial.dto.js';
import { ImpactoPatrimonialService } from './impacto-patrimonial.service.js';

describe('REP-08', () => {
  const usuario = { id: 1, rol: Rol.ENTE_PUBLICO };
  it('limita la ruta al ente público', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, ImpactoPatrimonialController.prototype.consultar),
    ).toEqual([Rol.ENTE_PUBLICO]);
  });

  it.each([{ inicio: '2026-02-30' }, { idHito: -1 }, { franja: '22-24' }])(
    'rechaza filtros inválidos: %o',
    async (filtro) => {
      const pipe = new ValidationPipe({ transform: true, whitelist: true });
      await expect(
        pipe.transform(filtro, { type: 'query', metatype: ConsultarImpactoPatrimonialDto }),
      ).rejects.toThrow(BadRequestException);
    },
  );

  it('rechaza un rango invertido antes de consultar', async () => {
    const query = vi.fn();
    const servicio = new ImpactoPatrimonialService({ query } as unknown as DataSource);
    await expect(
      servicio.consultar({ inicio: '2026-03-02', fin: '2026-03-01' }, usuario),
    ).rejects.toThrow(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });

  it('conserva todas las franjas pico empatadas', async () => {
    const query = vi
      .fn()
      .mockResolvedValue([
        {
          totalGeneral: { total: 2, porFranja: [0, 1, 1, 0, 0, 0, 0, 0] },
          municipios: [{ hitos: [{}] }],
        },
      ]);
    const servicio = new ImpactoPatrimonialService({ query } as unknown as DataSource);
    const r = await servicio.consultar({ idHito: 4 }, usuario);
    expect(r.kpis).toEqual({
      visitas: 2,
      municipios: 1,
      hitos: 1,
      franjasPico: ['08-10', '10-12'],
    });
    expect(query).toHaveBeenCalledWith(expect.any(String), [null, null, null, null, 4, null]);
  });

  it('entrega la matriz de ocho columnas sin pico para un período sin visitas', async () => {
    const totalGeneral = { total: 0, porFranja: Array(8).fill(0) };
    const query = vi.fn().mockResolvedValue([{ totalGeneral, municipios: [] }]);
    const servicio = new ImpactoPatrimonialService({ query } as unknown as DataSource);
    const r = await servicio.consultar(
      { inicio: '2026-01-01', fin: '2026-01-31', franja: '10-12' },
      usuario,
    );
    expect(r.kpis).toEqual({ visitas: 0, municipios: 0, hitos: 0, franjasPico: [] });
    expect(r.totalGeneral).toEqual(totalGeneral);
    expect(query).toHaveBeenCalledWith(expect.any(String), [
      '2026-01-01',
      '2026-01-31',
      null,
      null,
      null,
      10,
    ]);
  });
});
