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

export const MODALIDADES = ['metro', 'autobús', 'embarcadero', 'teleférico'];
export const ESTADOS = ['activa', 'en mantenimiento', 'fuera de servicio'];
export const EQUIPOS = [
  'techo o marquesina',
  'iluminación nocturna',
  'taquilla',
  'vigilancia permanente',
  'estacionamiento de transferencia',
  'resguardo de bicicletas',
];
export const COLUMNAS = [
  'codigo',
  'nombre',
  'modalidad',
  'estado',
  'via',
  'accesibilidad',
  'tarifa',
] as const;
export type OrdenParada = (typeof COLUMNAS)[number];
const presente = (_: unknown, valor: unknown) => valor !== undefined;
const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CambiosParadaDto {
  @ValidateIf(presente)
  @Transform(recortar)
  @IsString()
  @Length(1, 20, { message: 'El código debe tener entre 1 y 20 caracteres.' })
  codigo?: string;
  @ValidateIf(presente)
  @Transform(recortar)
  @IsString()
  @Length(1, 100, { message: 'El nombre debe tener entre 1 y 100 caracteres.' })
  nombre?: string;
  @ValidateIf(presente)
  @IsIn(MODALIDADES, { message: 'Selecciona una modalidad válida.' })
  modalidad?: string;
  @ValidateIf(presente)
  @IsIn(ESTADOS, { message: 'Selecciona un estado de parada válido.' })
  estado?: string;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'La tarifa admite dos decimales.' })
  @Min(0)
  @Max(9999999999.99)
  tarifa?: number | null;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(30) accesibilidad?: string | null;
  @IsOptional() @IsInt() @Min(1) @Max(99999) frecuencia?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(999999) capacidad?: number | null;
  @ValidateIf(presente) @IsInt() @Min(1) @Max(9999999999) viaId?: number;
  @ValidateIf(presente) @IsNumber({ maxDecimalPlaces: 6 }) @Min(-90) @Max(90) latitud?: number;
  @ValidateIf(presente) @IsNumber({ maxDecimalPlaces: 6 }) @Min(-180) @Max(180) longitud?: number;
  @ValidateIf(presente)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(-99999.99)
  @Max(99999.99)
  elevacion?: number;
  @ValidateIf(presente) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999.99) altura?: number;
  @ValidateIf(presente)
  @IsArray()
  @ArrayUnique()
  @IsIn(EQUIPOS, {
    each: true,
    message: 'El inventario contiene un tipo de equipamiento inválido.',
  })
  equipamiento?: string[];
  @ValidateIf(presente)
  @IsArray()
  @ArrayNotEmpty({ message: 'Selecciona al menos un horario oficial.' })
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(9999999999, { each: true })
  horarios?: number[];
}

export class ConsultaParadasDto extends PaginacionDto {
  @IsOptional() @IsIn(MODALIDADES) modalidad?: string;
  @IsOptional() @IsIn(ESTADOS) estado?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) viaId?: number;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(30) accesibilidad?: string;
  @IsOptional() @IsIn(EQUIPOS) equipamiento?: string;
  @IsOptional() @IsIn(COLUMNAS) declare sortBy?: OrdenParada;
}
