import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';

/** Rechaza texto vacío, exponentes, valores no finitos y redondeos implícitos de NUMERIC. */
export function Decimal(escala: number, minimo: number, maximo: number): PropertyDecorator {
  const patron = new RegExp(escala ? `^[+-]?\\d+(?:\\.\\d{1,${escala}})?$` : '^[+]?\\d+$');
  return applyDecorators(
    Transform(({ value }: { value: unknown }) => {
      if (typeof value !== 'string' && typeof value !== 'number') return NaN;
      const texto = String(value);
      return patron.test(texto) ? Number(texto) : NaN;
    }),
    IsNumber({}, { message: `$property debe ser un número con hasta ${escala} decimales.` }),
    Min(minimo, { message: `$property debe ser mayor o igual a ${minimo}.` }),
    Max(maximo, { message: `$property debe ser menor o igual a ${maximo}.` }),
  );
}

export class CoordenadasDto {
  @Decimal(6, -90, 90)
  latitud!: number;

  @Decimal(6, -180, 180)
  longitud!: number;
}

export class CrearPuntoDto extends CoordenadasDto {
  @Decimal(0, 1, 9_999_999_999)
  idHito!: number;

  @Decimal(2, -99999.99, 99999.99)
  altitudRespectoSuelo!: number;

  @Decimal(3, 0, 359.999)
  azimut!: number;

  @Decimal(3, -90, 90)
  inclinacion!: number;

  @Decimal(3, 0, 359.999)
  rotacion!: number;

  @Decimal(2, 0.01, 999999.99)
  radioEfectivo!: number;

  @Decimal(3, 0.001, 999.999)
  escalaVisualizacion!: number;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'La referencia del recurso es obligatoria.' })
  @MaxLength(255)
  recursoTridimensional!: string;
}

// PATCH hereda las reglas de alta y permite omitir propiedades, pero no asignar null.
const SiPresente = () => ValidateIf((_obj: object, valor: unknown) => valor !== undefined);
export class ActualizarPuntoDto extends CrearPuntoDto {
  @SiPresente() declare idHito: number;
  @SiPresente() declare latitud: number;
  @SiPresente() declare longitud: number;
  @SiPresente() declare altitudRespectoSuelo: number;
  @SiPresente() declare azimut: number;
  @SiPresente() declare inclinacion: number;
  @SiPresente() declare rotacion: number;
  @SiPresente() declare radioEfectivo: number;
  @SiPresente() declare escalaVisualizacion: number;
  @SiPresente() declare recursoTridimensional: string;
}

export const COLUMNAS_PUNTO = {
  id: 'id_punto_geoespacial',
  idHito: 'id_hito',
  latitud: 'latitud',
  longitud: 'longitud',
  altitudRespectoSuelo: 'altitud_respecto_suelo',
  azimut: 'azimut',
  inclinacion: 'inclinacion',
  rotacion: 'rotacion',
  radioEfectivo: 'radio_efectivo',
  escalaVisualizacion: 'escala_visualizacion',
  recursoTridimensional: 'recurso_tridimensional',
} as const;

export type OrdenPunto = keyof typeof COLUMNAS_PUNTO | 'nombreHito';
export class ConsultarPuntosDto extends PaginacionDto {
  @IsIn([...Object.keys(COLUMNAS_PUNTO), 'nombreHito'], { message: 'Columna de orden inválida.' })
  declare sortBy?: OrdenPunto;

  @IsOptional()
  @Decimal(0, 1, 9_999_999_999)
  idHito?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  recurso?: string;

  @IsOptional()
  @Decimal(2, 0, 999999.99)
  radioMin?: number;

  @IsOptional()
  @Decimal(2, 0, 999999.99)
  radioMax?: number;
}
