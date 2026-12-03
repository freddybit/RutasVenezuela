import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';

export const SORT_PARROQUIAS = ['nombre', 'municipio', 'estado', 'totalHitos', 'id'] as const;
export type SortParroquia = (typeof SORT_PARROQUIAS)[number];

/** Parámetros de consulta paginada para parroquias. */
export class ConsultarParroquiasDto extends PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un número entero.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un número entero.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado?: number;

  @IsOptional()
  @IsIn(SORT_PARROQUIAS, {
    message: 'sortBy debe ser nombre, municipio, estado, totalHitos o id.',
  })
  override sortBy?: SortParroquia = 'nombre';
}

/** Cuerpo para crear una parroquia dentro de un municipio. */
export class CrearParroquiaDto {
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un número entero.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio!: number;

  @IsString({ message: 'El nombre de la parroquia debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre de la parroquia es obligatorio.' })
  @MaxLength(80, { message: 'El nombre de la parroquia no puede superar los 80 caracteres.' })
  nombre!: string;
}

/** Cuerpo para actualizar una parroquia existente. */
export class ActualizarParroquiaDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un número entero.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio?: number;

  @IsOptional()
  @IsString({ message: 'El nombre de la parroquia debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre de la parroquia no puede estar vacío.' })
  @MaxLength(80, { message: 'El nombre de la parroquia no puede superar los 80 caracteres.' })
  nombre?: string;
}
