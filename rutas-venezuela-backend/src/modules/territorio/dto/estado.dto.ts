import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';

export const SORT_ESTADOS = ['nombre', 'totalMunicipios', 'id'] as const;
export type SortEstado = (typeof SORT_ESTADOS)[number];

/** Parámetros de consulta paginada para estados. */
export class ConsultarEstadosDto extends PaginacionDto {
  @IsOptional()
  @IsIn(SORT_ESTADOS, {
    message: 'sortBy debe ser nombre, totalMunicipios o id.',
  })
  override sortBy?: SortEstado = 'nombre';
}

/** Cuerpo para registrar un estado junto con al menos un municipio inicial (`[RR-01]`). */
export class CrearEstadoDto {
  @IsString({ message: 'El nombre del estado debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del estado es obligatorio.' })
  @MaxLength(50, { message: 'El nombre del estado no puede superar los 50 caracteres.' })
  nombre!: string;

  @IsArray({ message: 'municipiosIniciales debe ser un arreglo de nombres.' })
  @ArrayMinSize(1, {
    message: 'RR-01: Todo estado debe registrarse con al menos un municipio inicial.',
  })
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value)
      ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
      : value,
  )
  @IsString({ each: true, message: 'Cada municipio inicial debe ser una cadena de texto.' })
  @IsNotEmpty({ each: true, message: 'Ningún municipio inicial puede estar vacío.' })
  @MaxLength(80, {
    each: true,
    message: 'Cada municipio inicial no puede superar los 80 caracteres.',
  })
  municipiosIniciales!: string[];
}

/** Cuerpo para actualizar el nombre de un estado. */
export class ActualizarEstadoDto {
  @IsString({ message: 'El nombre del estado debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del estado es obligatorio.' })
  @MaxLength(50, { message: 'El nombre del estado no puede superar los 50 caracteres.' })
  nombre!: string;
}
