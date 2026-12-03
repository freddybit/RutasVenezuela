import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import type { EstadoResena, TipoDestinoResena } from '../models/resena.model.js';

export const TIPOS_DESTINO_RESENA = ['hito', 'ruta'] as const;
export const ESTADOS_RESENA = ['visible', 'oculta por moderación'] as const;
export const SORT_RESENAS = [
  'fechaEmision',
  'calificacion',
  'indiceSeguridad',
  'estado',
  'id',
] as const;

export type SortResena = (typeof SORT_RESENAS)[number];

/** Parámetros de consulta paginada para evaluaciones de experiencia (`[REQ-21]`). */
export class ConsultarResenasDto extends PaginacionDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(TIPOS_DESTINO_RESENA, { message: 'tipoDestino debe ser hito o ruta.' })
  tipoDestino?: TipoDestinoResena;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idHito debe ser un número entero.' })
  @Min(1, { message: 'idHito debe ser mayor o igual a 1.' })
  idHito?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idRuta debe ser un número entero.' })
  @Min(1, { message: 'idRuta debe ser mayor o igual a 1.' })
  idRuta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'calificacionMin debe ser un número entero.' })
  @Min(1, { message: 'calificacionMin debe estar entre 1 y 5.' })
  @Max(5, { message: 'calificacionMin debe estar entre 1 y 5.' })
  calificacionMin?: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_RESENA, {
    message: 'estado debe ser visible u oculta por moderación.',
  })
  estado?: EstadoResena;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'mias debe ser true o false.' })
  mias?: 'true' | 'false';

  @IsOptional()
  @IsIn(SORT_RESENAS, {
    message: 'sortBy debe ser fechaEmision, calificacion, indiceSeguridad, estado o id.',
  })
  override sortBy?: SortResena = 'fechaEmision';
}

/** Cuerpo para publicar una nueva reseña verificada (`[REQ-21]`, `[RR-49]`..`[RR-51]`). */
export class CrearResenaDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idHito debe ser un número entero.' })
  @Min(1, { message: 'idHito debe ser mayor o igual a 1.' })
  idHito?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idRutaTuristica debe ser un número entero.' })
  @Min(1, { message: 'idRutaTuristica debe ser mayor o igual a 1.' })
  idRutaTuristica?: number | null;

  @Type(() => Number)
  @IsInt({ message: 'calificacion debe ser un número entero.' })
  @Min(1, { message: 'La calificación mínima es 1.' })
  @Max(5, { message: 'La calificación máxima es 5.' })
  calificacion!: number;

  @Type(() => Number)
  @IsInt({ message: 'indiceSeguridad debe ser un número entero.' })
  @Min(1, { message: 'El índice de seguridad mínimo es 1.' })
  @Max(5, { message: 'El índice de seguridad máximo es 5.' })
  indiceSeguridad!: number;

  @IsString({ message: 'La opinión debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'La opinión es obligatoria.' })
  @MinLength(5, { message: 'La opinión debe tener al menos 5 caracteres.' })
  @MaxLength(1000, { message: 'La opinión no puede superar los 1000 caracteres.' })
  opinion!: string;
}

/** Cuerpo para editar una reseña propia (`[REQ-21]`). */
export class ActualizarResenaDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'calificacion debe ser un número entero.' })
  @Min(1, { message: 'La calificación mínima es 1.' })
  @Max(5, { message: 'La calificación máxima es 5.' })
  calificacion?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'indiceSeguridad debe ser un número entero.' })
  @Min(1, { message: 'El índice de seguridad mínimo es 1.' })
  @Max(5, { message: 'El índice de seguridad máximo es 5.' })
  indiceSeguridad?: number;

  @IsOptional()
  @IsString({ message: 'La opinión debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(5, { message: 'La opinión debe tener al menos 5 caracteres.' })
  @MaxLength(1000, { message: 'La opinión no puede superar los 1000 caracteres.' })
  opinion?: string;
}

/** Cuerpo para moderación lógica de reseñas por administrador (`[REQ-21]`). */
export class ModerarResenaDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_RESENA, {
    message: 'estadoResenia debe ser visible u oculta por moderación.',
  })
  estadoResenia!: EstadoResena;
}
