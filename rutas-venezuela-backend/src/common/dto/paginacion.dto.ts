import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export type OrdenPaginacion = 'ASC' | 'DESC';

export interface MetaPaginacion {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: string;
  order: OrdenPaginacion;
}

export interface ResultadoPaginado<T> {
  data: T[];
  meta: MetaPaginacion;
}

/**
 * DTO transversal para paginación, ordenamiento y búsqueda textual del lado del servidor (D-03).
 */
export class PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El parámetro page debe ser un número entero.' })
  @Min(1, { message: 'El parámetro page debe ser mayor o igual a 1.' })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El parámetro limit debe ser un número entero.' })
  @Min(1, { message: 'El parámetro limit debe ser mayor o igual a 1.' })
  @Max(100, { message: 'El parámetro limit no puede ser mayor a 100.' })
  limit: number = 10;

  @IsOptional()
  @IsString({ message: 'El parámetro sortBy debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  sortBy?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsIn(['ASC', 'DESC'], { message: 'El parámetro order debe ser ASC o DESC.' })
  order: OrdenPaginacion = 'ASC';

  @IsOptional()
  @IsString({ message: 'El parámetro q debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  q?: string;
}

export interface OpcionesPaginar {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenPaginacion;
}

/**
 * Construye la respuesta paginada estándar `{ data, meta }`.
 */
export function paginar<T>(
  data: T[],
  total: number,
  opciones: OpcionesPaginar = {},
): ResultadoPaginado<T> {
  const page = Math.max(1, opciones.page ?? 1);
  const limit = Math.min(100, Math.max(1, opciones.limit ?? 10));
  const totalNormalizado = Math.max(0, total);
  const totalPages = totalNormalizado === 0 ? 0 : Math.ceil(totalNormalizado / limit);

  return {
    data,
    meta: {
      page,
      limit,
      total: totalNormalizado,
      totalPages,
      sortBy: opciones.sortBy ?? 'id',
      order: opciones.order ?? 'ASC',
    },
  };
}
