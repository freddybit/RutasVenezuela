import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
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
import type { TipoReglaInsignia } from '../models/pasaporte.model.js';

export const TIPOS_REGLA_INSIGNIA = ['categoría', 'ruta'] as const;

export const SORT_SELLOS = ['fechaPaso', 'hito', 'estado', 'validado', 'id'] as const;
export type SortSello = (typeof SORT_SELLOS)[number];

export const SORT_RANGOS = ['sellosMinimos', 'nombreRango', 'totalPasaportes', 'id'] as const;
export type SortRango = (typeof SORT_RANGOS)[number];

export const SORT_RECORRIDOS = ['ruta', 'completado', 'fechaCompletado', 'avance', 'id'] as const;
export type SortRecorrido = (typeof SORT_RECORRIDOS)[number];

export const SORT_INSIGNIAS = [
  'titulo',
  'tipoRegla',
  'cantidadSellos',
  'totalObtenidas',
  'id',
] as const;
export type SortInsignia = (typeof SORT_INSIGNIAS)[number];

function normalizarTipoRegla(valor: unknown): unknown {
  if (typeof valor !== 'string') {
    return valor;
  }
  const limpio = valor.trim().toLowerCase();
  return limpio === 'categoria' ? 'categoría' : limpio;
}

/** Parámetros de consulta paginada para la bitácora de sellos (`paso`). */
export class ConsultarSellosDto extends PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idVisitante debe ser un número entero.' })
  @Min(1, { message: 'idVisitante debe ser mayor o igual a 1.' })
  idVisitante?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un número entero.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado?: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'La categoría debe ser texto.' })
  categoria?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'validado debe ser true o false.' })
  validado?: 'true' | 'false';

  @IsOptional()
  @IsDateString({}, { message: 'desde debe tener formato YYYY-MM-DD.' })
  desde?: string;

  @IsOptional()
  @IsDateString({}, { message: 'hasta debe tener formato YYYY-MM-DD.' })
  hasta?: string;

  @IsOptional()
  @IsIn(SORT_SELLOS, {
    message: 'sortBy debe ser fechaPaso, hito, estado, validado o id.',
  })
  override sortBy?: SortSello = 'fechaPaso';
}

/** Consulta paginada del catálogo de rangos de explorador (`[REQ-31]`). */
export class ConsultarRangosDto extends PaginacionDto {
  @IsOptional()
  @IsIn(SORT_RANGOS, {
    message: 'sortBy debe ser sellosMinimos, nombreRango, totalPasaportes o id.',
  })
  override sortBy?: SortRango = 'sellosMinimos';
}

/** Cuerpo para crear un rango de explorador (`[RR-61]`). */
export class CrearRangoDto {
  @IsString({ message: 'El nombre del rango debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del rango es obligatorio.' })
  @MaxLength(50, { message: 'El nombre del rango no puede superar los 50 caracteres.' })
  nombreRango!: string;

  @Type(() => Number)
  @IsInt({ message: 'sellosMinimos debe ser un número entero.' })
  @Min(0, { message: 'sellosMinimos debe ser mayor o igual a 0.' })
  sellosMinimos!: number;
}

/** Cuerpo para actualizar un rango de explorador existente. */
export class ActualizarRangoDto {
  @IsOptional()
  @IsString({ message: 'El nombre del rango debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del rango no puede estar vacío.' })
  @MaxLength(50, { message: 'El nombre del rango no puede superar los 50 caracteres.' })
  nombreRango?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'sellosMinimos debe ser un número entero.' })
  @Min(0, { message: 'sellosMinimos debe ser mayor o igual a 0.' })
  sellosMinimos?: number;
}

/** Consulta paginada del catálogo de insignias turísticas (`[REQ-31]`). */
export class ConsultarInsigniasDto extends PaginacionDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => normalizarTipoRegla(value))
  @IsIn(TIPOS_REGLA_INSIGNIA, {
    message: 'tipoRegla debe ser categoría o ruta.',
  })
  tipoRegla?: TipoReglaInsignia;

  @IsOptional()
  @IsIn(SORT_INSIGNIAS, {
    message: 'sortBy debe ser titulo, tipoRegla, cantidadSellos, totalObtenidas o id.',
  })
  override sortBy?: SortInsignia = 'titulo';
}

/** Cuerpo para crear una insignia turística (`[RR-66]`). */
export class CrearInsigniaDto {
  @IsString({ message: 'El título de la insignia debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El título de la insignia es obligatorio.' })
  @MaxLength(100, { message: 'El título no puede superar los 100 caracteres.' })
  tituloInsignia!: string;

  @IsString({ message: 'La descripción debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'La descripción es obligatoria.' })
  @MaxLength(1000, { message: 'La descripción no puede superar los 1000 caracteres.' })
  descripcion!: string;

  @IsOptional()
  @IsString({ message: 'El icono debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(255, { message: 'El icono no puede superar los 255 caracteres.' })
  icono?: string;

  @Transform(({ value }: { value: unknown }) => normalizarTipoRegla(value))
  @IsIn(TIPOS_REGLA_INSIGNIA, {
    message: 'tipoRegla debe ser categoría o ruta.',
  })
  tipoRegla!: TipoReglaInsignia;

  @IsOptional()
  @IsString({ message: 'categoriaRequerida debe ser texto.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @MaxLength(50, { message: 'La categoría requerida no puede superar los 50 caracteres.' })
  categoriaRequerida?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'cantidadSellos debe ser un número entero.' })
  @Min(1, { message: 'cantidadSellos debe ser al menos 1.' })
  cantidadSellos?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idRutaTuristica debe ser un número entero.' })
  @Min(1, { message: 'idRutaTuristica debe ser mayor o igual a 1.' })
  idRutaTuristica?: number | null;
}

/** Cuerpo para actualizar una insignia turística existente (`[RR-66]`). */
export class ActualizarInsigniaDto {
  @IsOptional()
  @IsString({ message: 'El título de la insignia debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El título no puede estar vacío.' })
  @MaxLength(100, { message: 'El título no puede superar los 100 caracteres.' })
  tituloInsignia?: string;

  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'La descripción no puede estar vacía.' })
  @MaxLength(1000, { message: 'La descripción no puede superar los 1000 caracteres.' })
  descripcion?: string;

  @IsOptional()
  @IsString({ message: 'El icono debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El icono no puede estar vacío.' })
  @MaxLength(255, { message: 'El icono no puede superar los 255 caracteres.' })
  icono?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => normalizarTipoRegla(value))
  @IsIn(TIPOS_REGLA_INSIGNIA, {
    message: 'tipoRegla debe ser categoría o ruta.',
  })
  tipoRegla?: TipoReglaInsignia;

  @IsOptional()
  @IsString({ message: 'categoriaRequerida debe ser texto.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @MaxLength(50, { message: 'La categoría requerida no puede superar los 50 caracteres.' })
  categoriaRequerida?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'cantidadSellos debe ser un número entero.' })
  @Min(1, { message: 'cantidadSellos debe ser al menos 1.' })
  cantidadSellos?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idRutaTuristica debe ser un número entero.' })
  @Min(1, { message: 'idRutaTuristica debe ser mayor o igual a 1.' })
  idRutaTuristica?: number | null;
}

/** Parámetros para consultar hitos sellables. */
export class ConsultarHitosSellablesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idVisitante debe ser un número entero.' })
  @Min(1, { message: 'idVisitante debe ser mayor o igual a 1.' })
  idVisitante?: number;
}

/** Cuerpo para estampar un sello presencial en `paso` (`[REQ-20]`). */
export class CrearSelloDto {
  @Type(() => Number)
  @IsInt({ message: 'idHito debe ser un número entero.' })
  @Min(1, { message: 'idHito debe ser mayor o igual a 1.' })
  idHito!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idVisitante debe ser un número entero.' })
  @Min(1, { message: 'idVisitante debe ser mayor o igual a 1.' })
  idVisitante?: number;

  @IsOptional()
  @IsDateString({}, { message: 'fechaPaso debe tener formato YYYY-MM-DD.' })
  fechaPaso?: string;

  @IsOptional()
  @IsString({ message: 'horaPaso debe ser texto.' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'horaPaso debe tener formato HH:MM o HH:MM:SS.',
  })
  horaPaso?: string;
}

/** Parámetros de consulta paginada para recorridos del visitante (`[REQ-20]`). */
export class ConsultarRecorridosDto extends PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idVisitante debe ser un número entero.' })
  @Min(1, { message: 'idVisitante debe ser mayor o igual a 1.' })
  idVisitante?: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'completado debe ser true o false.' })
  completado?: 'true' | 'false';

  @IsOptional()
  @IsIn(SORT_RECORRIDOS, {
    message: 'sortBy debe ser ruta, completado, fechaCompletado, avance o id.',
  })
  override sortBy?: SortRecorrido = 'avance';
}

/** Cuerpo opcional para cerrar un recorrido completado (`[RR-47]`). */
export class CompletarRecorridoDto {
  @IsOptional()
  @IsDateString({}, { message: 'fechaCompletado debe tener formato fecha ISO.' })
  fechaCompletado?: string;
}
