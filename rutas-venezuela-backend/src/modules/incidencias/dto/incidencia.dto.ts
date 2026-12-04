import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import type {
  EstadoOperativoIncidencia,
  NivelSeveridadIncidencia,
  TipoAfectadoIncidencia,
} from '../models/incidencia.model.js';

export const ESTADOS_OPERATIVOS_INCIDENCIA: readonly EstadoOperativoIncidencia[] = [
  'preliminar',
  'activo',
  'resuelto',
];

export const NIVELES_SEVERIDAD_INCIDENCIA: readonly NivelSeveridadIncidencia[] = [
  'bajo',
  'medio',
  'crítico',
];

export const TIPOS_AFECTADO_INCIDENCIA: readonly TipoAfectadoIncidencia[] = ['hito', 'via'];

export const SORTS_INCIDENCIA = [
  'fechaDeteccion',
  'numeroReporte',
  'nivelSeveridad',
  'estadoOperativo',
  'fechaResolucion',
  'id',
] as const;

export type SortIncidencia = (typeof SORTS_INCIDENCIA)[number];

const REGEX_FECHA_SOLA = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_FECHA_HORA = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?$/;
const REGEX_HORA = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

export class ListarIncidenciasQueryDto extends PaginacionDto {
  @IsOptional()
  @IsIn(SORTS_INCIDENCIA, {
    message:
      'sortBy debe ser fechaDeteccion, numeroReporte, nivelSeveridad, estadoOperativo, fechaResolucion o id.',
  })
  declare sortBy?: SortIncidencia;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_OPERATIVOS_INCIDENCIA, {
    message: 'estadoOperativo debe ser preliminar, activo o resuelto.',
  })
  estadoOperativo?: EstadoOperativoIncidencia;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(NIVELES_SEVERIDAD_INCIDENCIA, {
    message: 'nivelSeveridad debe ser bajo, medio o crítico.',
  })
  nivelSeveridad?: NivelSeveridadIncidencia;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(TIPOS_AFECTADO_INCIDENCIA, {
    message: 'tipoAfectado debe ser hito o via.',
  })
  tipoAfectado?: TipoAfectadoIncidencia;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idHito debe ser un entero positivo.' })
  @Min(1, { message: 'idHito debe ser mayor o igual a 1.' })
  idHito?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idInfraestructuraFisica debe ser un entero positivo.' })
  @Min(1, { message: 'idInfraestructuraFisica debe ser mayor o igual a 1.' })
  idInfraestructuraFisica?: number;

  @IsOptional()
  @IsString({ message: 'desde debe tener formato YYYY-MM-DD.' })
  @Matches(REGEX_FECHA_SOLA, { message: 'desde debe tener formato YYYY-MM-DD.' })
  desde?: string;

  @IsOptional()
  @IsString({ message: 'hasta debe tener formato YYYY-MM-DD.' })
  @Matches(REGEX_FECHA_SOLA, { message: 'hasta debe tener formato YYYY-MM-DD.' })
  hasta?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'soloMios debe ser true o false.' })
  soloMios?: 'true' | 'false';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['mia'], { message: 'competencia solo admite el valor mia.' })
  competencia?: 'mia';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'vencidos debe ser true o false.' })
  vencidos?: 'true' | 'false';
}

export class CrearIncidenciaDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idHito debe ser un entero positivo.' })
  @Min(1, { message: 'idHito debe ser mayor o igual a 1.' })
  idHito?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idInfraestructuraFisica debe ser un entero positivo.' })
  @Min(1, { message: 'idInfraestructuraFisica debe ser mayor o igual a 1.' })
  idInfraestructuraFisica?: number;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(NIVELES_SEVERIDAD_INCIDENCIA, {
    message: 'nivelSeveridad debe ser bajo, medio o crítico.',
  })
  nivelSeveridad!: NivelSeveridadIncidencia;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'narrativaEvento debe ser texto.' })
  @IsNotEmpty({ message: 'narrativaEvento es obligatoria.' })
  @MinLength(10, { message: 'narrativaEvento debe tener al menos 10 caracteres.' })
  @MaxLength(2000, { message: 'narrativaEvento no puede exceder los 2000 caracteres.' })
  narrativaEvento!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'fechaDeteccion debe ser una fecha válida.' })
  @Matches(REGEX_FECHA_HORA, {
    message: 'fechaDeteccion debe tener formato YYYY-MM-DD o ISO fecha/hora.',
  })
  fechaDeteccion?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'horaDeteccion debe tener formato HH:mm o HH:mm:ss.' })
  @Matches(REGEX_HORA, {
    message: 'horaDeteccion debe tener formato válido HH:mm o HH:mm:ss.',
  })
  horaDeteccion?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'fechaResolucion debe ser una fecha válida.' })
  @Matches(REGEX_FECHA_HORA, {
    message: 'fechaResolucion debe tener formato YYYY-MM-DD o ISO fecha/hora.',
  })
  fechaResolucion?: string;
}

export class ActualizarIncidenciaPreliminarDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'narrativaEvento debe ser texto.' })
  @MinLength(10, { message: 'narrativaEvento debe tener al menos 10 caracteres.' })
  @MaxLength(2000, { message: 'narrativaEvento no puede exceder los 2000 caracteres.' })
  narrativaEvento?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(NIVELES_SEVERIDAD_INCIDENCIA, {
    message: 'nivelSeveridad debe ser bajo, medio o crítico.',
  })
  nivelSeveridad?: NivelSeveridadIncidencia;
}

export class VerificarIncidenciaDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'fechaResolucion es obligatoria.' })
  @IsNotEmpty({ message: 'fechaResolucion es obligatoria.' })
  @Matches(REGEX_FECHA_HORA, {
    message: 'fechaResolucion debe tener formato YYYY-MM-DD o ISO fecha/hora.',
  })
  fechaResolucion!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(NIVELES_SEVERIDAD_INCIDENCIA, {
    message: 'nivelSeveridad debe ser bajo, medio o crítico.',
  })
  nivelSeveridad?: NivelSeveridadIncidencia;
}

export class ProrrogarIncidenciaDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'fechaProrroga es obligatoria.' })
  @IsNotEmpty({ message: 'fechaProrroga es obligatoria.' })
  @Matches(REGEX_FECHA_HORA, {
    message: 'fechaProrroga debe tener formato YYYY-MM-DD o ISO fecha/hora.',
  })
  fechaProrroga!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'justificacionProrroga debe ser texto.' })
  @IsNotEmpty({ message: 'justificacionProrroga es obligatoria.' })
  @MinLength(5, { message: 'justificacionProrroga debe tener al menos 5 caracteres.' })
  @MaxLength(2000, { message: 'justificacionProrroga no puede exceder los 2000 caracteres.' })
  justificacionProrroga!: string;
}
