import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';

export const SORT_MUNICIPIOS = ['nombre', 'estado', 'totalParroquias', 'id'] as const;
export type SortMunicipio = (typeof SORT_MUNICIPIOS)[number];

/** Parámetros de consulta paginada para municipios. */
export class ConsultarMunicipiosDto extends PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un número entero.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado?: number;

  @IsOptional()
  @IsIn(SORT_MUNICIPIOS, {
    message: 'sortBy debe ser nombre, estado, totalParroquias o id.',
  })
  override sortBy?: SortMunicipio = 'nombre';
}

/** Cuerpo para crear un municipio dentro de un estado. */
export class CrearMunicipioDto {
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un número entero.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado!: number;

  @IsString({ message: 'El nombre del municipio debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del municipio es obligatorio.' })
  @MaxLength(80, { message: 'El nombre del municipio no puede superar los 80 caracteres.' })
  nombre!: string;
}

/** Cuerpo para actualizar un municipio existente. */
export class ActualizarMunicipioDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un número entero.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado?: number;

  @IsOptional()
  @IsString({ message: 'El nombre del municipio debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del municipio no puede estar vacío.' })
  @MaxLength(80, { message: 'El nombre del municipio no puede superar los 80 caracteres.' })
  nombre?: string;
}
