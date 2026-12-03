import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import { ESTADOS_CRONOGRAMA, type EstadoCronograma } from '../models/cronograma.model.js';
import { CrearActividadDto } from './actividad.dto.js';

export const SORT_CRONOGRAMAS_VALIDOS = [
  'fechaInicio',
  'fechaFin',
  'nombre',
  'estado',
  'actividades',
  'id',
] as const;

export type SortCronograma = (typeof SORT_CRONOGRAMAS_VALIDOS)[number];

export class ConsultarCronogramasDto extends PaginacionDto {
  @IsOptional()
  @IsIn(ESTADOS_CRONOGRAMA, {
    message: 'El estado debe ser Activo o Finalizado.',
  })
  estado?: EstadoCronograma;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'El parámetro desde debe tener formato YYYY-MM-DD.',
  })
  desde?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'El parámetro hasta debe tener formato YYYY-MM-DD.',
  })
  hasta?: string;

  @IsOptional()
  @IsIn(SORT_CRONOGRAMAS_VALIDOS, {
    message: 'El parámetro sortBy contiene un campo de ordenamiento no permitido.',
  })
  declare sortBy?: SortCronograma;
}

export class CrearCronogramaDto {
  @IsString({ message: 'El nombre del cronograma debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre del cronograma es obligatorio.' })
  @MaxLength(100, { message: 'El nombre del cronograma no puede superar 100 caracteres.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  nombre!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de inicio debe tener formato YYYY-MM-DD.',
  })
  fechaInicio!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de fin debe tener formato YYYY-MM-DD.',
  })
  fechaFin!: string;

  @IsArray({ message: 'RR-08: Las actividades deben enviarse como una lista.' })
  @ArrayMinSize(1, {
    message: 'RR-08: Todo cronograma debe incluir al menos una actividad.',
  })
  @ValidateNested({ each: true })
  @Type(() => CrearActividadDto)
  actividades!: CrearActividadDto[];
}

export class ActualizarCronogramaDto {
  @IsOptional()
  @IsString({ message: 'El nombre del cronograma debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre del cronograma no puede estar vacío.' })
  @MaxLength(100, { message: 'El nombre del cronograma no puede superar 100 caracteres.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  nombre?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de inicio debe tener formato YYYY-MM-DD.',
  })
  fechaInicio?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de fin debe tener formato YYYY-MM-DD.',
  })
  fechaFin?: string;
}
