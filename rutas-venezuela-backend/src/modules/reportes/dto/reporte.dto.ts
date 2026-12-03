import { Transform, Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';

const NIVELES_DIFICULTAD = ['baja', 'media', 'alta'] as const;
const TIPOS_RUTA = ['fija', 'dinamica'] as const;
const ESTADOS_HITO = [
  'disponible',
  'en restauración',
  'clausurado temporalmente',
  'cerrado permanentemente',
] as const;

/** Parámetros de filtro para `[REP-01]` Expediente del Visitante y Pasaporte. */
export class ConsultarReporteExpedienteDto {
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
  @IsIn(['true', 'false'], { message: 'soloValidos debe ser true o false.' })
  soloValidos?: 'true' | 'false' = 'true';
}

/** Parámetros de filtro para `[REP-02]` Auditoría de Rutas, Cobertura y Progreso. */
export class ConsultarReporteCoberturaRutasDto {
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
  @IsIn(NIVELES_DIFICULTAD, { message: 'dificultad debe ser baja, media o alta.' })
  dificultad?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(TIPOS_RUTA, { message: 'tipo debe ser fija o dinamica.' })
  tipo?: 'fija' | 'dinamica';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idVisitante debe ser un número entero.' })
  @Min(1, { message: 'idVisitante debe ser mayor o igual a 1.' })
  idVisitante?: number;
}

/** Parámetros de filtro para `[REP-03]` Catálogo Geográfico 3D y Afluencia de Hitos. */
export class ConsultarReporteAfluenciaHitosDto {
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
  @IsIn(['true', 'false'], { message: 'soloMismaCoordenada debe ser true o false.' })
  soloMismaCoordenada?: 'true' | 'false';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['mia', 'todas'], { message: 'competencia debe ser mia o todas.' })
  competencia?: 'mia' | 'todas';
}
