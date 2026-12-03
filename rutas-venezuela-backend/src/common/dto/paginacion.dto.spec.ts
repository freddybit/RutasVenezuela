import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { PaginacionDto, paginar } from './paginacion.dto.js';

describe('PaginacionDto', () => {
  it('debe usar los valores por defecto cuando no se envían parámetros', async () => {
    const dto = plainToInstance(PaginacionDto, {});
    const errores = await validate(dto);

    expect(errores).toHaveLength(0);
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(10);
    expect(dto.order).toBe('ASC');
  });

  it('debe transformar números, normalizar order a mayúsculas y recortar espacios en q', async () => {
    const dto = plainToInstance(PaginacionDto, {
      page: '2',
      limit: '25',
      sortBy: ' nombre ',
      order: 'desc',
      q: '  Mérida  ',
    });
    const errores = await validate(dto);

    expect(errores).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(25);
    expect(dto.sortBy).toBe('nombre');
    expect(dto.order).toBe('DESC');
    expect(dto.q).toBe('Mérida');
  });

  it('debe rechazar page menor a 1, limit mayor a 100 y order inválido', async () => {
    const dto = plainToInstance(PaginacionDto, {
      page: 0,
      limit: 101,
      order: 'RANDOM',
    });
    const errores = await validate(dto);

    const propiedadesConError = errores.map((e) => e.property);
    expect(propiedadesConError).toContain('page');
    expect(propiedadesConError).toContain('limit');
    expect(propiedadesConError).toContain('order');
  });
});

describe('paginar()', () => {
  it('debe retornar el formato estándar { data, meta } con cálculo de totalPages', () => {
    const resultado = paginar([{ id: 1 }, { id: 2 }], 25, {
      page: 2,
      limit: 10,
      sortBy: 'nombre',
      order: 'DESC',
    });

    expect(resultado).toEqual({
      data: [{ id: 1 }, { id: 2 }],
      meta: {
        page: 2,
        limit: 10,
        total: 25,
        totalPages: 3,
        sortBy: 'nombre',
        order: 'DESC',
      },
    });
  });

  it('debe retornar totalPages en 0 cuando total es 0', () => {
    const resultado = paginar([], 0, {});

    expect(resultado).toEqual({
      data: [],
      meta: {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        sortBy: 'id',
        order: 'ASC',
      },
    });
  });
});
