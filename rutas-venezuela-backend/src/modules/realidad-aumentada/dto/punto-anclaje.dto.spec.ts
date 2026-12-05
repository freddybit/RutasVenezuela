import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { ActualizarPuntoDto, ConsultarPuntosDto, CrearPuntoDto } from './punto-anclaje.dto.js';
import { ConsultaProximidadDto } from './consulta-proximidad.dto.js';

const anclaje = {
  idHito: 4,
  latitud: 10.50071,
  longitud: -66.89759,
  altitudRespectoSuelo: 1.5,
  azimut: 359.999,
  inclinacion: -90,
  rotacion: 0,
  radioEfectivo: 15,
  escalaVisualizacion: 1,
  recursoTridimensional: 'ar/modelos/hito_04_principal.glb',
};

describe('Validación de anclajes RA', () => {
  it('acepta el anclaje del Teatro Teresa Carreño con orientación en el límite', async () => {
    expect(await validate(plainToInstance(CrearPuntoDto, anclaje))).toEqual([]);
  });

  it.each([
    ['latitud', 90.000001],
    ['longitud', -180.000001],
    ['altitudRespectoSuelo', 0.001],
    ['azimut', 360],
    ['inclinacion', 90.001],
    ['rotacion', -0.001],
    ['radioEfectivo', 0],
    ['escalaVisualizacion', 0],
    ['escalaVisualizacion', 1000],
    ['radioEfectivo', 0.009],
    ['recursoTridimensional', '  '],
    ['idHito', 0],
  ])('rechaza %s = %s en altas y cambios parciales', async (campo, valor) => {
    const alta = plainToInstance(CrearPuntoDto, { ...anclaje, [campo]: valor });
    const cambio = plainToInstance(ActualizarPuntoDto, { [campo]: valor });
    for (const dto of [alta, cambio]) {
      expect((await validate(dto)).map((e) => e.property)).toContain(campo);
    }
  });

  it('acepta PATCH parcial y rechaza null explícito', async () => {
    expect(await validate(plainToInstance(ActualizarPuntoDto, { inclinacion: 90 }))).toEqual([]);
    expect(await validate(plainToInstance(ActualizarPuntoDto, { inclinacion: null }))).toHaveLength(
      1,
    );
  });

  it.each(['', ' ', '1e1', '0xA', '10.0000001', 'NaN', null, true])(
    'rechaza la latitud de consulta %s',
    async (latitud) => {
      const dto = plainToInstance(ConsultaProximidadDto, {
        latitud,
        longitud: -66.9,
        elevacion: 900,
      });
      expect((await validate(dto)).map((e) => e.property)).toEqual(['latitud']);
    },
  );

  it('permite ordenar solo por columnas admitidas', async () => {
    expect(
      await validate(plainToInstance(ConsultarPuntosDto, { sortBy: 'radioEfectivo' })),
    ).toEqual([]);
    expect(await validate(plainToInstance(ConsultarPuntosDto, { sortBy: 'otro' }))).toHaveLength(1);
  });
});
