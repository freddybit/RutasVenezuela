import { Transform, Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';

const ESTADOS_HITO = [
  'disponible',
  'en restauración',
  'clausurado temporalmente',
  'cerrado permanentemente',
] as const;

const TIPOS_REGISTRO_HISTORIAL = ['todos', 'recorrido', 'visita', 'credencial'] as const;

/** Parámetros de filtro para `[REP-04]` Cobertura Territorial del Catálogo Patrimonial. */
export class ConsultarReporteCoberturaTerritorialDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un número entero.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un número entero.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio?: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_HITO, { message: 'estadoOperativo no válido.' })
  estadoOperativo?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'soloSinHitos debe ser true o false.' })
  soloSinHitos?: 'true' | 'false';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['mia', 'todas'], { message: 'competencia debe ser mia o todas.' })
  competencia?: 'mia' | 'todas';
}

/** Parámetros de filtro para `[REP-05]` Cobertura de Realidad Aumentada de los Hitos. */
export class ConsultarReporteCoberturaRaDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un número entero.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un número entero.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio?: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'categoria debe ser texto.' })
  categoria?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_HITO, { message: 'estadoOperativo no válido.' })
  estadoOperativo?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'soloSinAnclajes debe ser true o false.' })
  soloSinAnclajes?: 'true' | 'false';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['mia', 'todas'], { message: 'competencia debe ser mia o todas.' })
  competencia?: 'mia' | 'todas';
}

/** Parámetros de filtro para `[REP-06]` Historial del Visitante. */
export class ConsultarReporteHistorialVisitanteDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idVisitante debe ser un número entero.' })
  @Min(1, { message: 'idVisitante debe ser mayor o igual a 1.' })
  idVisitante?: number;

  @IsOptional()
  @IsDateString({}, { message: 'desde debe tener formato YYYY-MM-DD.' })
  desde?: string;

  @IsOptional()
  @IsDateString({}, { message: 'hasta debe tener formato YYYY-MM-DD.' })
  hasta?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(TIPOS_REGISTRO_HISTORIAL, {
    message: 'tipoRegistro debe ser todos, recorrido, visita o credencial.',
  })
  tipoRegistro?: 'todos' | 'recorrido' | 'visita' | 'credencial' = 'todos';
}
