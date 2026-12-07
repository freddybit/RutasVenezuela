import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import {
  ESTADOS_RUTA,
  type EstadoRuta,
  NIVELES_DIFICULTAD,
  PREFERENCIAS_TRANSPORTE,
} from '../models/ruta.model.js';

export const SORT_RUTAS = [
  'nombre',
  'duracion',
  'dificultad',
  'recorridosRealizados',
  'municipio',
  'estadoRuta',
  'id',
] as const;
export type SortRuta = (typeof SORT_RUTAS)[number];

const REGEX_HORA = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/** Parámetros de consulta paginada y filtrada para rutas turísticas (`[REQ-08]`, `[REQ-27]`). */
export class ConsultarRutasDto extends PaginacionDto {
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
  @IsString({ message: 'categoria debe ser una cadena de texto.' })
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
  @IsIn(['fija', 'dinamica'], { message: 'tipo debe ser fija o dinamica.' })
  tipo?: 'fija' | 'dinamica';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_RUTA, { message: 'estadoRuta debe ser activa o inactiva.' })
  estadoRuta?: EstadoRuta;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'soloFavoritas debe ser true o false.' })
  soloFavoritas?: 'true' | 'false';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'soloAsignadas debe ser true o false.' })
  soloAsignadas?: 'true' | 'false';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'soloMias debe ser true o false.' })
  soloMias?: 'true' | 'false';

  @IsOptional()
  @IsIn(SORT_RUTAS, {
    message:
      'sortBy debe ser nombre, duracion, dificultad, recorridosRealizados, municipio, estadoRuta o id.',
  })
  override sortBy?: SortRuta = 'nombre';
}

/** Cuerpo para crear una ruta turística fija (admin) o dinámica (visitante) (`[REQ-08]`). */
export class CrearRutaDto {
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un número entero.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio!: number;

  @IsString({ message: 'El nombre del recorrido debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del recorrido es obligatorio.' })
  @MaxLength(150, { message: 'El nombre del recorrido no puede superar los 150 caracteres.' })
  nombreRecorrido!: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'La duración debe ser un número válido en horas.' })
  @Min(0.25, { message: 'La duración mínima es 0.25 horas.' })
  @Max(999.99, { message: 'La duración máxima permitida es 999.99 horas.' })
  duracion!: number;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(NIVELES_DIFICULTAD, { message: 'nivelDificultad debe ser baja, media o alta.' })
  nivelDificultad!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim().toLowerCase() : null,
  )
  @IsIn(PREFERENCIAS_TRANSPORTE, {
    message:
      'preferenciaTransporte debe ser a pie, bicicleta, transporte público o vehículo adaptado.',
  })
  preferenciaTransporte?: string | null;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim() : null,
  )
  @Matches(REGEX_HORA, { message: 'horaInicio debe tener formato HH:mm o HH:mm:ss.' })
  horaInicio?: string | null;

  @IsArray({ message: 'idsHitos debe ser un arreglo ordenado de hitos.' })
  @ArrayMinSize(2, { message: '[RR-15] Una ruta turística requiere al menos 2 hitos.' })
  @ArrayUnique({ message: 'No puedes repetir el mismo hito en la ruta.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada idHito debe ser un número entero.' })
  @Min(1, { each: true, message: 'Cada idHito debe ser mayor o igual a 1.' })
  idsHitos!: number[];

  @IsArray({ message: 'idsVias debe ser un arreglo de vías.' })
  @ArrayMinSize(1, { message: '[RR-15] Una ruta turística requiere al menos 1 vía en se_despliega.' })
  @ArrayUnique({ message: 'No puedes repetir la misma vía.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada idVia debe ser un número entero.' })
  @Min(1, { each: true, message: 'Cada idVia debe ser mayor o igual a 1.' })
  idsVias!: number[];
}

/** Cuerpo para actualizar metadatos, secuencia de hitos o vías de una ruta (`[REQ-08]`). */
export class ActualizarRutaDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un número entero.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio?: number;

  @IsOptional()
  @IsString({ message: 'El nombre del recorrido debe ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del recorrido no puede quedar vacío.' })
  @MaxLength(150, { message: 'El nombre del recorrido no puede superar los 150 caracteres.' })
  nombreRecorrido?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'La duración debe ser un número válido en horas.' })
  @Min(0.25, { message: 'La duración mínima es 0.25 horas.' })
  @Max(999.99, { message: 'La duración máxima permitida es 999.99 horas.' })
  duracion?: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(NIVELES_DIFICULTAD, { message: 'nivelDificultad debe ser baja, media o alta.' })
  nivelDificultad?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim().toLowerCase() : null,
  )
  @IsIn(PREFERENCIAS_TRANSPORTE, {
    message:
      'preferenciaTransporte debe ser a pie, bicicleta, transporte público o vehículo adaptado.',
  })
  preferenciaTransporte?: string | null;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim() : null,
  )
  @Matches(REGEX_HORA, { message: 'horaInicio debe tener formato HH:mm o HH:mm:ss.' })
  horaInicio?: string | null;

  @IsOptional()
  @IsArray({ message: 'idsHitos debe ser un arreglo ordenado de hitos.' })
  @ArrayMinSize(2, { message: '[RR-15] Una ruta turística requiere al menos 2 hitos.' })
  @ArrayUnique({ message: 'No puedes repetir el mismo hito en la ruta.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada idHito debe ser un número entero.' })
  @Min(1, { each: true, message: 'Cada idHito debe ser mayor o igual a 1.' })
  idsHitos?: number[];

  @IsOptional()
  @IsArray({ message: 'idsVias debe ser un arreglo de vías.' })
  @ArrayMinSize(1, { message: '[RR-15] Una ruta turística requiere al menos 1 vía en se_despliega.' })
  @ArrayUnique({ message: 'No puedes repetir la misma vía.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada idVia debe ser un número entero.' })
  @Min(1, { each: true, message: 'Cada idVia debe ser mayor o igual a 1.' })
  idsVias?: number[];
}

export class CambiarEstadoRutaDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_RUTA, { message: 'estadoRuta debe ser activa o inactiva.' })
  estadoRuta!: EstadoRuta;
}

export class ConsultarEtaDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined,
  )
  @Matches(REGEX_HORA, { message: 'horaSalida debe tener formato HH:mm o HH:mm:ss.' })
  horaSalida?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim().toLowerCase() : undefined,
  )
  @IsIn(PREFERENCIAS_TRANSPORTE, {
    message:
      'modoTransporte debe ser a pie, bicicleta, transporte público o vehículo adaptado.',
  })
  modoTransporte?: string;
}
