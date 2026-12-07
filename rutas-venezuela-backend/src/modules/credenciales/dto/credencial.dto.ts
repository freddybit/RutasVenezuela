import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import type { EstadoPase, TipoDestinoCredencial } from '../models/credencial.model.js';

export const ESTADOS_PASE = ['emitido', 'canjeado', 'cancelado', 'vencido'] as const;
export const TIPOS_DESTINO_CREDENCIAL = ['hito', 'experiencia'] as const;
export const SORT_CREDENCIALES = [
  'fechaCredencial',
  'codigo',
  'montoAbonado',
  'estadoPase',
  'fechaHoraCanje',
  'id',
] as const;

export type SortCredencial = (typeof SORT_CREDENCIALES)[number];

/** Parámetros de consulta paginada para credenciales digitales (`[REQ-16]`, `[REQ-17]`). */
export class ConsultarCredencialesDto extends PaginacionDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_PASE, {
    message: 'estadoPase debe ser emitido, canjeado, cancelado o vencido.',
  })
  estadoPase?: EstadoPase;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(TIPOS_DESTINO_CREDENCIAL, {
    message: 'tipoDestino debe ser hito o experiencia.',
  })
  tipoDestino?: TipoDestinoCredencial;

  @IsOptional()
  @IsDateString({}, { message: 'desde debe tener formato YYYY-MM-DD.' })
  desde?: string;

  @IsOptional()
  @IsDateString({}, { message: 'hasta debe tener formato YYYY-MM-DD.' })
  hasta?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idVisitante debe ser un número entero.' })
  @Min(1, { message: 'idVisitante debe ser mayor o igual a 1.' })
  idVisitante?: number;

  @IsOptional()
  @IsIn(SORT_CREDENCIALES, {
    message:
      'sortBy debe ser fechaCredencial, codigo, montoAbonado, estadoPase, fechaHoraCanje o id.',
  })
  override sortBy?: SortCredencial = 'fechaCredencial';
}

/** Cuerpo para emitir una nueva credencial digital (`[REQ-16]`, `[RR-31]`..`[RR-37]`). */
export class CrearCredencialDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idHito debe ser un número entero.' })
  @Min(1, { message: 'idHito debe ser mayor o igual a 1.' })
  idHito?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idExperienciaTuristica debe ser un número entero.' })
  @Min(1, { message: 'idExperienciaTuristica debe ser mayor o igual a 1.' })
  idExperienciaTuristica?: number | null;

  @IsDateString({}, { message: 'fechaCredencial debe tener formato YYYY-MM-DD.' })
  fechaCredencial!: string;

  @IsString({ message: 'horaCredencial es obligatoria.' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'horaCredencial debe tener formato HH:MM o HH:MM:SS.',
  })
  horaCredencial!: string;

  @Type(() => Number)
  @IsInt({ message: 'cantidadBeneficiarios debe ser un número entero.' })
  @Min(1, { message: 'cantidadBeneficiarios debe ser al menos 1.' })
  cantidadBeneficiarios!: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'montoAbonado debe ser numérico.' })
  @Min(0, { message: 'montoAbonado no puede ser negativo.' })
  montoAbonado!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idVisitante debe ser un número entero.' })
  @Min(1, { message: 'idVisitante debe ser mayor o igual a 1.' })
  idVisitante?: number;
}

/** Cuerpo opcional para ejecutar el canje en punto de control (`[REQ-17]`). */
export class CanjearCredencialDto {
  @IsOptional()
  @IsDateString({}, { message: 'fechaHoraCanje debe tener formato ISO válido.' })
  fechaHoraCanje?: string;
}
