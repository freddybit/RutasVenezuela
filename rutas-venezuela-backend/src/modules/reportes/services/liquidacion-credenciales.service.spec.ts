import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import { LiquidacionCredencialesController } from '../controllers/liquidacion-credenciales.controller.js';
import { ConsultarLiquidacionCredencialesDto } from '../dto/liquidacion-credenciales.dto.js';
import { LiquidacionCredencialesService } from './liquidacion-credenciales.service.js';

describe('REP-09', () => {
  const guia = { rol: Rol.GUIA, id: 1 };
  it('autoriza exclusivamente a guías y comercios', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, LiquidacionCredencialesController.prototype.consultar),
    ).toEqual([Rol.COMERCIO, Rol.GUIA]);
  });

  it.each([{ inicio: '2026-02-30' }, { idHito: 0 }, { idExperiencia: 'texto' }])(
    'rechaza filtros inválidos %o',
    async (filtro) => {
      const pipe = new ValidationPipe({ transform: true, whitelist: true });
      await expect(
        pipe.transform(filtro, { type: 'query', metatype: ConsultarLiquidacionCredencialesDto }),
      ).rejects.toThrow(BadRequestException);
    },
  );

  it.each([
    { inicio: '2026-04-02', fin: '2026-04-01' },
    { idHito: 1, idExperiencia: 1 },
  ])('rechaza la combinación de filtros antes de ejecutar SQL %o', async (filtros) => {
    const query = vi.fn();
    const servicio = new LiquidacionCredencialesService({ query } as unknown as DataSource);
    await expect(servicio.consultar(filtros, guia)).rejects.toThrow(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });

  it('obtiene el actor desde la sesión aunque la petición intente seleccionar otro perfil', async () => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true });
    const filtros = (await pipe.transform(
      { idExperiencia: '5', idActor: 99, idPerfil: 20, rol: 'guia' },
      { type: 'query', metatype: ConsultarLiquidacionCredencialesDto },
    )) as ConsultarLiquidacionCredencialesDto;
    const totalPeriodo = { credenciales: 1, beneficiarios: 4, montoBs: '204.00' };
    const query = vi.fn().mockResolvedValue([{ meses: [], cantidadServicios: 1, totalPeriodo }]);
    const servicio = new LiquidacionCredencialesService({ query } as unknown as DataSource);
    const respuesta = await servicio.consultar(filtros, { rol: Rol.COMERCIO, id: 5 });
    expect(query).toHaveBeenCalledWith(expect.any(String), ['comercio', 5, null, null, null, 5]);
    expect(respuesta.generador).toEqual({ rol: 'comercio', idActor: 5 });
    expect(respuesta.kpis).toEqual({ ...totalPeriodo, servicios: 1 });
    expect(respuesta.filtros).toEqual({ inicio: null, fin: null, idHito: null, idExperiencia: 5 });
  });
});
