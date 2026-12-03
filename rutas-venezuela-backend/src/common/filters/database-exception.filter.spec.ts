import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { DatabaseExceptionFilter } from './database-exception.filter.js';

function crearHostMock() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const getResponse = vi.fn().mockReturnValue({ status });
  const switchToHttp = vi.fn().mockReturnValue({ getResponse });

  const host = { switchToHttp } as unknown as ArgumentsHost;
  return { host, status, json };
}

function crearQueryError(driverError: Record<string, unknown>): QueryFailedError {
  const error = new Error(String(driverError.message ?? 'Error SQL'));
  return new QueryFailedError('SELECT 1', [], Object.assign(error, driverError));
}

describe('DatabaseExceptionFilter', () => {
  const filter = new DatabaseExceptionFilter();

  it('debe traducir 23505 a 409 Conflict en español', () => {
    const { host, status, json } = crearHostMock();
    const error = crearQueryError({ code: '23505' });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.CONFLICT,
      error: 'Conflict',
      message: 'Ya existe un registro con los mismos datos únicos.',
      codigoPg: '23505',
    });
  });

  it.each([
    ['23503', 'Referencia inválida: el registro relacionado no existe o está en uso.'],
    ['23514', 'Los datos incumplen una restricción de validación en la base de datos.'],
    ['23502', 'Falta un campo obligatorio requerido por la base de datos.'],
  ])('debe traducir %s a 400 Bad Request en español', (codigo, mensajeEsperado) => {
    const { host, status, json } = crearHostMock();
    const error = crearQueryError({ code: codigo });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      error: 'Bad Request',
      message: mensajeEsperado,
      codigoPg: codigo,
    });
  });

  it('debe traducir P0001 (triggers) a 400 Bad Request conservando el mensaje del trigger', () => {
    const { host, status, json } = crearHostMock();
    const error = crearQueryError({
      code: 'P0001',
      message: 'No se puede registrar actividad en un cronograma cancelado.',
    });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      error: 'Bad Request',
      message: 'No se puede registrar actividad en un cronograma cancelado.',
      codigoPg: 'P0001',
    });
  });

  it('debe devolver 500 Internal Server Error cuando el código no está mapeado', () => {
    const { host, status, json } = crearHostMock();
    const error = crearQueryError({ code: '42P01' });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'Error interno al procesar la operación en la base de datos.',
    });
  });
});
