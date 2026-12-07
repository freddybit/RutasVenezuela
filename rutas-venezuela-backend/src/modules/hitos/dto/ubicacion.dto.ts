import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';

export const SORT_UBICACIONES_VALIDOS = [
  'id',
  'latitud',
  'longitud',
  'elevacion',
  'altura',
] as const;

export type SortUbicacion = (typeof SORT_UBICACIONES_VALIDOS)[number];

/** Convierte `'true'`/`'false'` en booleano estricto sin usar `@Type(() => Boolean)`. */
export function transformarBooleanoQuery({ value }: { value: unknown }): unknown {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    const normalizado = value.trim().toLowerCase();
    if (normalizado === 'true') {
      return true;
    }
    if (normalizado === 'false') {
      return false;
    }
  }
  return value;
}

export class UbicacionHitoDto {
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 6 },
    { message: 'RR-02: La latitud debe ser un número con hasta 6 decimales.' },
  )
  @Min(-90, { message: 'RR-02: La latitud debe estar entre -90 y 90 grados.' })
  @Max(90, { message: 'RR-02: La latitud debe estar entre -90 y 90 grados.' })
  latitud!: number;

  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 6 },
    { message: 'RR-02: La longitud debe ser un número con hasta 6 decimales.' },
  )
  @Min(-180, { message: 'RR-02: La longitud debe estar entre -180 y 180 grados.' })
  @Max(180, { message: 'RR-02: La longitud debe estar entre -180 y 180 grados.' })
  longitud!: number;

  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'La elevación sobre el nivel del mar debe tener hasta 2 decimales.' },
  )
  @Min(-500, { message: 'La elevación sobre el nivel del mar debe ser mayor o igual a -500 m.' })
  @Max(9000, { message: 'La elevación sobre el nivel del mar no puede superar 9000 m.' })
  elevacionSobreNivelMar!: number;

  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'RR-02: La altura dentro de la estructura debe tener hasta 2 decimales.' },
  )
  @Min(0, { message: 'RR-02: La altura dentro de la estructura no puede ser negativa.' })
  @Max(9999.99, { message: 'La altura dentro de la estructura no puede superar 9999.99 m.' })
  alturaDentroEstructura!: number;
}

export class ActualizarUbicacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 6 },
    { message: 'RR-02: La latitud debe ser un número con hasta 6 decimales.' },
  )
  @Min(-90, { message: 'RR-02: La latitud debe estar entre -90 y 90 grados.' })
  @Max(90, { message: 'RR-02: La latitud debe estar entre -90 y 90 grados.' })
  latitud?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 6 },
    { message: 'RR-02: La longitud debe ser un número con hasta 6 decimales.' },
  )
  @Min(-180, { message: 'RR-02: La longitud debe estar entre -180 y 180 grados.' })
  @Max(180, { message: 'RR-02: La longitud debe estar entre -180 y 180 grados.' })
  longitud?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'La elevación sobre el nivel del mar debe tener hasta 2 decimales.' },
  )
  @Min(-500, { message: 'La elevación sobre el nivel del mar debe ser mayor o igual a -500 m.' })
  @Max(9000, { message: 'La elevación sobre el nivel del mar no puede superar 9000 m.' })
  elevacionSobreNivelMar?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'RR-02: La altura dentro de la estructura debe tener hasta 2 decimales.' },
  )
  @Min(0, { message: 'RR-02: La altura dentro de la estructura no puede ser negativa.' })
  @Max(9999.99, { message: 'La altura dentro de la estructura no puede superar 9999.99 m.' })
  alturaDentroEstructura?: number;
}

export class ConsultarUbicacionesDto extends PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(-90)
  @Max(90)
  latitud?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(-180)
  @Max(180)
  longitud?: number;

  @IsOptional()
  @Transform(transformarBooleanoQuery)
  @IsBoolean({ message: 'El parámetro soloSinUso debe ser true o false.' })
  soloSinUso?: boolean;

  @IsOptional()
  @IsIn(SORT_UBICACIONES_VALIDOS, {
    message: 'sortBy debe ser id, latitud, longitud, elevacion o altura.',
  })
  declare sortBy?: SortUbicacion;
}
