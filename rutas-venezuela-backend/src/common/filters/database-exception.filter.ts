import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { QueryFailedError } from 'typeorm';

interface ErrorDriverPg {
  code?: string;
  detail?: string;
  constraint?: string;
  message?: string;
}

interface MapeoErrorPg {
  status: HttpStatus;
  error: string;
  mensajePorDefecto: string;
  usarMensajeDriver?: boolean;
}

const MAPEO_CODIGOS_PG: Record<string, MapeoErrorPg> = {
  '23505': {
    status: HttpStatus.CONFLICT,
    error: 'Conflict',
    mensajePorDefecto: 'Ya existe un registro con los mismos datos únicos.',
  },
  '23503': {
    status: HttpStatus.BAD_REQUEST,
    error: 'Bad Request',
    mensajePorDefecto: 'Referencia inválida: el registro relacionado no existe o está en uso.',
  },
  '23514': {
    status: HttpStatus.BAD_REQUEST,
    error: 'Bad Request',
    mensajePorDefecto: 'Los datos incumplen una restricción de validación en la base de datos.',
  },
  '23502': {
    status: HttpStatus.BAD_REQUEST,
    error: 'Bad Request',
    mensajePorDefecto: 'Falta un campo obligatorio requerido por la base de datos.',
  },
  P0001: {
    status: HttpStatus.BAD_REQUEST,
    error: 'Bad Request',
    mensajePorDefecto: 'Regla de negocio rechazada por la base de datos.',
    usarMensajeDriver: true,
  },
};

/**
 * Traduce errores de PostgreSQL lanzados por TypeORM a respuestas HTTP legibles en español.
 */
@Catch(QueryFailedError)
export class DatabaseExceptionFilter implements ExceptionFilter {
  catch(exception: QueryFailedError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const driverError = (exception.driverError ?? exception) as ErrorDriverPg;
    const codigo = driverError.code;
    const mapeo = codigo ? MAPEO_CODIGOS_PG[codigo] : undefined;

    if (!mapeo) {
      response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'Internal Server Error',
        message: 'Error interno al procesar la operación en la base de datos.',
      });
      return;
    }

    const message =
      mapeo.usarMensajeDriver && driverError.message?.trim()
        ? driverError.message.trim()
        : mapeo.mensajePorDefecto;

    response.status(mapeo.status).json({
      statusCode: mapeo.status,
      error: mapeo.error,
      message,
      codigoPg: codigo,
    });
  }
}
