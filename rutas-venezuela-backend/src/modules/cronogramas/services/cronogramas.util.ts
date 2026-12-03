import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import { esCodigoPg, obtenerConstraintPg } from '../../../common/utils/postgres-error.util.js';
import type { HitoDetalle } from '../../hitos/models/hito.model.js';
import type { HitoContextoCronograma } from '../models/cronograma.model.js';

interface ErrorDriverConMensaje {
  message?: string;
  driverError?: {
    message?: string;
  };
}

/**
 * Extrae el subconjunto de contexto del hito requerido por el módulo de cronogramas (`D-18`, `M-08`).
 */
export function mapearHitoContexto(hito: HitoDetalle): HitoContextoCronograma {
  return {
    id: hito.id,
    nombre: hito.nombre,
    estadoOperativo: hito.estadoOperativo,
    libreAcceso: hito.libreAcceso,
    admiteActividades: hito.admiteActividades,
    categorias: hito.categorias,
    parroquia: hito.parroquia,
    municipio: hito.municipio,
    estado: hito.estado,
    enMiCompetencia: hito.enMiCompetencia,
  };
}

/**
 * Valida que una cadena `YYYY-MM-DD` corresponda a una fecha real en el calendario gregoriano.
 */
export function validarFechaCalendario(fecha: string, etiqueta: string): void {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!match) {
    throw new BadRequestException(`La ${etiqueta} debe tener formato YYYY-MM-DD.`);
  }
  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const dt = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    dt.getUTCFullYear() !== anio ||
    dt.getUTCMonth() !== mes - 1 ||
    dt.getUTCDate() !== dia
  ) {
    throw new BadRequestException(`La ${etiqueta} (${fecha}) no es válida en el calendario.`);
  }
}

/**
 * Valida los filtros opcionales `desde` y `hasta` de las consultas (`desde <= hasta`).
 */
export function validarRangoFechasConsulta(desde?: string, hasta?: string): void {
  if (desde) {
    validarFechaCalendario(desde, 'fecha inicial (desde)');
  }
  if (hasta) {
    validarFechaCalendario(hasta, 'fecha final (hasta)');
  }
  if (desde && hasta && desde > hasta) {
    throw new BadRequestException('La fecha final no puede ser anterior a la inicial.');
  }
}

/**
 * Exige que el usuario autenticado tenga competencia territorial para escribir sobre el hito (`D-20`, `D-26`).
 */
export function verificarPermisoEscrituraHito(
  hito: HitoContextoCronograma,
  usuario: UsuarioSesion,
): void {
  if (usuario.rol === Rol.ENTE_PUBLICO && !hito.enMiCompetencia) {
    throw new ForbiddenException('No tienes competencia territorial sobre el municipio de este hito.');
  }
}

/**
 * Traduce errores de unicidad o triggers `P0001` de PostgreSQL a excepciones HTTP semánticas (`409` / `422`).
 */
export function lanzarSiErrorPgCronograma(error: unknown): void {
  if (esCodigoPg(error, '23505')) {
    const constraint = obtenerConstraintPg(error);
    if (constraint === 'uq_cronograma_clave') {
      throw new ConflictException(
        'Este hito ya tiene un cronograma con ese nombre y fecha de inicio.',
      );
    }
    if (constraint === 'uq_actividad_clave') {
      throw new ConflictException(
        'El cronograma ya tiene una actividad con ese nombre en la misma fecha.',
      );
    }
    throw new ConflictException('Ya existe un registro con los mismos datos únicos.');
  }

  if (esCodigoPg(error, 'P0001')) {
    const err = error as ErrorDriverConMensaje;
    const mensaje =
      err.driverError?.message?.trim() ??
      err.message?.trim() ??
      'Operación rechazada por una regla relacional en la base de datos.';
    if (mensaje.startsWith('RR-08:')) {
      throw new ConflictException(mensaje);
    }
    throw new UnprocessableEntityException(mensaje);
  }
}
