import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import { ESTADOS_ACTIVIDAD, type EstadoActividad } from '../models/cronograma.model.js';

export const SORT_ACTIVIDADES_VALIDOS = [
  'fecha',
  'horaInicio',
  'nombre',
  'tipo',
  'cupo',
  'costo',
  'estado',
  'cronograma',
  'id',
] as const;

export type SortActividad = (typeof SORT_ACTIVIDADES_VALIDOS)[number];

function transformarNumeroOpcionalNullable(value: unknown): unknown {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const limpio = value.trim();
    return limpio.length === 0 ? null : Number(limpio);
  }
  return value;
}

export class CrearActividadDto {
  @IsString({ message: 'El nombre de la actividad debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre de la actividad es obligatorio.' })
  @MaxLength(100, { message: 'El nombre de la actividad no puede superar 100 caracteres.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  nombre!: string;

  @IsString({ message: 'El tipo de actividad debe ser texto.' })
  @IsNotEmpty({ message: 'El tipo de actividad es obligatorio.' })
  @MaxLength(50, { message: 'El tipo de actividad no puede superar 50 caracteres.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  tipo!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de la actividad debe tener formato YYYY-MM-DD.',
  })
  fecha!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora de inicio debe tener formato HH:mm (24h).',
  })
  horaInicio!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora de fin debe tener formato HH:mm (24h).',
  })
  horaFin!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => transformarNumeroOpcionalNullable(value))
  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsInt({ message: 'RR-10: El cupo máximo debe ser un número entero.' })
  @Min(1, { message: 'RR-10: El cupo máximo debe ser un entero entre 1 y 999999.' })
  @Max(999999, { message: 'RR-10: El cupo máximo debe ser un entero entre 1 y 999999.' })
  cupoMaximo?: number | null;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => transformarNumeroOpcionalNullable(value))
  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'RR-10: El costo de entrada debe ser numérico con hasta 2 decimales.' },
  )
  @Min(0, { message: 'RR-10: El costo de entrada debe ser 0 o mayor.' })
  @Max(99999999.99, { message: 'RR-10: El costo de entrada supera el límite permitido.' })
  costoEntrada?: number | null;
}

export class ActualizarActividadDto {
  @IsOptional()
  @IsString({ message: 'El nombre de la actividad debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre de la actividad no puede estar vacío.' })
  @MaxLength(100, { message: 'El nombre de la actividad no puede superar 100 caracteres.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  nombre?: string;

  @IsOptional()
  @IsString({ message: 'El tipo de actividad debe ser texto.' })
  @IsNotEmpty({ message: 'El tipo de actividad no puede estar vacío.' })
  @MaxLength(50, { message: 'El tipo de actividad no puede superar 50 caracteres.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  tipo?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de la actividad debe tener formato YYYY-MM-DD.',
  })
  fecha?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora de inicio debe tener formato HH:mm (24h).',
  })
  horaInicio?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora de fin debe tener formato HH:mm (24h).',
  })
  horaFin?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => transformarNumeroOpcionalNullable(value))
  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsInt({ message: 'RR-10: El cupo máximo debe ser un número entero.' })
  @Min(1, { message: 'RR-10: El cupo máximo debe ser un entero entre 1 y 999999.' })
  @Max(999999, { message: 'RR-10: El cupo máximo debe ser un entero entre 1 y 999999.' })
  cupoMaximo?: number | null;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => transformarNumeroOpcionalNullable(value))
  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'RR-10: El costo de entrada debe ser numérico con hasta 2 decimales.' },
  )
  @Min(0, { message: 'RR-10: El costo de entrada debe ser 0 o mayor.' })
  @Max(99999999.99, { message: 'RR-10: El costo de entrada supera el límite permitido.' })
  costoEntrada?: number | null;
}

export class ConsultarActividadesDto extends PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idCronograma debe ser un entero.' })
  @Min(1, { message: 'idCronograma debe ser un entero positivo.' })
  idCronograma?: number;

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
  @IsString({ message: 'El parámetro tipo debe ser texto.' })
  @MaxLength(50, { message: 'El parámetro tipo no puede superar 50 caracteres.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  tipo?: string;

  @IsOptional()
  @IsIn(ESTADOS_ACTIVIDAD, {
    message: 'El estado debe ser Activa, Cancelada o Finalizada.',
  })
  estado?: EstadoActividad;

  @IsOptional()
  @IsIn(SORT_ACTIVIDADES_VALIDOS, {
    message: 'El parámetro sortBy contiene un campo de ordenamiento no permitido.',
  })
  declare sortBy?: SortActividad;
}

export class ConsultarTiposActividadDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idHito debe ser un entero.' })
  @Min(1, { message: 'idHito debe ser un entero positivo.' })
  idHito?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idCronograma debe ser un entero.' })
  @Min(1, { message: 'idCronograma debe ser un entero positivo.' })
  idCronograma?: number;
}
