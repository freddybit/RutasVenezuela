import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import { NIVELES_TERRITORIALES, type NivelTerritorial } from '../models/ente.model.js';

export const SORT_ENTES = [
  'denominacion',
  'rif',
  'nivelTerritorial',
  'funcionarioEnlace',
  'totalCompetencias',
  'id',
] as const;
export type SortEnte = (typeof SORT_ENTES)[number];

export const SORT_COMPETENCIAS = ['municipio', 'estado', 'id'] as const;
export type SortCompetencia = (typeof SORT_COMPETENCIAS)[number];

const REGEX_RIF_INSTITUCIONAL = /^[GJVECP]-\d{7,9}-\d$/i;

/** Parámetros de consulta paginada para entes públicos. */
export class ConsultarEntesDto extends PaginacionDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(NIVELES_TERRITORIALES, {
    message: 'nivelTerritorial debe ser nacional, estadal o municipal.',
  })
  nivelTerritorial?: NivelTerritorial;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un número entero.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un número entero.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio?: number;

  @IsOptional()
  @IsIn(SORT_ENTES, {
    message:
      'sortBy debe ser denominacion, rif, nivelTerritorial, funcionarioEnlace, totalCompetencias o id.',
  })
  override sortBy?: SortEnte = 'denominacion';
}

/** Cuerpo para registrar un ente público patrimonial junto con su perfil y competencias. */
export class CrearEntePublicoDto {
  @IsString({ message: 'El RIF debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsNotEmpty({ message: 'El RIF es obligatorio.' })
  @MaxLength(15, { message: 'El RIF no puede superar los 15 caracteres.' })
  @Matches(REGEX_RIF_INSTITUCIONAL, {
    message: 'El RIF debe seguir el formato institucional (ej. G-20004111-3).',
  })
  rif!: string;

  @IsString({ message: 'La denominación debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'La denominación oficial es obligatoria.' })
  @MaxLength(150, { message: 'La denominación no puede superar los 150 caracteres.' })
  denominacion!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(NIVELES_TERRITORIALES, {
    message: 'nivelTerritorial debe ser nacional, estadal o municipal.',
  })
  nivelTerritorial!: NivelTerritorial;

  @IsString({ message: 'El funcionario enlace debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El funcionario enlace es obligatorio.' })
  @MaxLength(100, { message: 'El funcionario enlace no puede superar los 100 caracteres.' })
  funcionarioEnlace!: string;

  @IsString({ message: 'El decreto de adscripción debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El decreto de adscripción es obligatorio.' })
  @MaxLength(150, { message: 'El decreto de adscripción no puede superar los 150 caracteres.' })
  decretoAdscripcion!: string;

  @IsString({ message: 'La contraseña debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La contraseña de acceso es obligatoria.' })
  @MaxLength(50, { message: 'La contraseña no puede superar los 50 caracteres.' })
  contrasena!: string;

  @IsOptional()
  @IsArray({ message: 'municipiosIds debe ser un arreglo de identificadores.' })
  @ArrayUnique({ message: 'municipiosIds no puede contener municipios repetidos.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada municipio debe ser un número entero.' })
  @Min(1, { each: true, message: 'Cada municipio debe ser mayor o igual a 1.' })
  municipiosIds?: number[];
}

/**
 * Cuerpo para actualizar un ente público existente.
 * El campo `rif` es inmutable y queda excluido explícitamente de este DTO.
 */
export class ActualizarEntePublicoDto {
  @IsOptional()
  @IsString({ message: 'La denominación debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'La denominación oficial no puede estar vacía.' })
  @MaxLength(150, { message: 'La denominación no puede superar los 150 caracteres.' })
  denominacion?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(NIVELES_TERRITORIALES, {
    message: 'nivelTerritorial debe ser nacional, estadal o municipal.',
  })
  nivelTerritorial?: NivelTerritorial;

  @IsOptional()
  @IsString({ message: 'El funcionario enlace debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El funcionario enlace no puede estar vacío.' })
  @MaxLength(100, { message: 'El funcionario enlace no puede superar los 100 caracteres.' })
  funcionarioEnlace?: string;

  @IsOptional()
  @IsString({ message: 'El decreto de adscripción debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El decreto de adscripción no puede estar vacío.' })
  @MaxLength(150, { message: 'El decreto de adscripción no puede superar los 150 caracteres.' })
  decretoAdscripcion?: string;

  @IsOptional()
  @IsString({ message: 'La contraseña debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La contraseña no puede estar vacía si se envía.' })
  @MaxLength(50, { message: 'La contraseña no puede superar los 50 caracteres.' })
  contrasena?: string;

  @IsOptional()
  @IsArray({ message: 'municipiosIds debe ser un arreglo de identificadores.' })
  @ArrayUnique({ message: 'municipiosIds no puede contener municipios repetidos.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada municipio debe ser un número entero.' })
  @Min(1, { each: true, message: 'Cada municipio debe ser mayor o igual a 1.' })
  municipiosIds?: number[];
}

/** Parámetros de consulta paginada para competencias de un ente público. */
export class ConsultarCompetenciasDto extends PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un número entero.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado?: number;

  @IsOptional()
  @IsIn(SORT_COMPETENCIAS, {
    message: 'sortBy debe ser municipio, estado o id.',
  })
  override sortBy?: SortCompetencia = 'municipio';
}

/** Cuerpo para agregar una competencia municipal individual. */
export class AsignarCompetenciaDto {
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un número entero.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio!: number;
}

/** Cuerpo para reemplazar atómicamente todas las competencias de un ente público. */
export class SincronizarCompetenciasDto {
  @IsArray({ message: 'municipiosIds debe ser un arreglo de identificadores.' })
  @ArrayUnique({ message: 'municipiosIds no puede contener municipios repetidos.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada municipio debe ser un número entero.' })
  @Min(1, { each: true, message: 'Cada municipio debe ser mayor o igual a 1.' })
  municipiosIds!: number[];
}
