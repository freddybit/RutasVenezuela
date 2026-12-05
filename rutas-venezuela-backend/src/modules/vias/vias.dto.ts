import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginacionDto } from '../../common/dto/paginacion.dto.js';

export const TIPOS = ['calle', 'avenida', 'bulevar', 'sendero', 'escalinata', 'puente'];
export const ESTADOS = ['abierta', 'cierre parcial', 'cierre total'];
export const MODOS = ['a pie', 'bicicleta', 'transporte público', 'vehículo adaptado'];
const presente = (_: unknown, valor: unknown) => valor !== undefined;
const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CambiosViaDto {
  @ValidateIf(presente)
  @Transform(recortar)
  @IsString()
  @Length(1, 20)
  codigo?: string;

  @ValidateIf(presente)
  @IsIn(TIPOS)
  tipo?: string;

  @ValidateIf(presente)
  @IsIn(ESTADOS)
  estado?: string;

  @IsOptional()
  @Transform(recortar)
  @IsString()
  @MaxLength(100)
  terreno?: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(-99999.99)
  @Max(99999.99)
  desnivel?: number | null;

  @ValidateIf(presente)
  @IsArray()
  @ArrayNotEmpty({ message: 'Selecciona al menos un modo de recorrido.' })
  @ArrayUnique()
  @IsIn(MODOS, { each: true })
  modos?: string[];
}

export class ConsultaViasDto extends PaginacionDto {
  @IsOptional() @IsIn(TIPOS) tipo?: string;
  @IsOptional() @IsIn(ESTADOS) estado?: string;
  @IsOptional() @IsIn(MODOS) modo?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) ruta?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) municipio?: number;
  @IsOptional()
  @IsIn(['codigo', 'tipo', 'estado', 'terreno', 'desnivel'])
  declare sortBy?: string;
}
