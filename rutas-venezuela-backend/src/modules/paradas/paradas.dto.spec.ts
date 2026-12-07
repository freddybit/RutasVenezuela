import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CambiosParadaDto } from './paradas.dto.js';

describe('Campos opcionales en la edición de paradas', () => {
  it('admite conservar horarios al editar solo equipamiento y retirar todo el inventario', async () => {
    const dto = plainToInstance(CambiosParadaDto, { equipamiento: [] });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.horarios).toBeUndefined();
  });

  it.each([{ valor: [] }, { valor: null }, { valor: [1, 1] }])('rechaza horarios vacíos, nulos o repetidos (%j)', async ({ valor }) => {
    const errores = await validate(plainToInstance(CambiosParadaDto, { horarios: valor }));
    expect(errores.map((error) => error.property)).toContain('horarios');
  });

  it('distingue tarifa gratuita, desconocida y negativa', async () => {
    for (const tarifa of [0, null]) {
      expect(await validate(plainToInstance(CambiosParadaDto, { tarifa }))).toHaveLength(0);
    }
    expect(await validate(plainToInstance(CambiosParadaDto, { tarifa: -1 }))).toHaveLength(1);
  });
});
