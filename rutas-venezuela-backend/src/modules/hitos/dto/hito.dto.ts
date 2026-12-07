import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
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
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import {
  DIAS_SEMANA_VALIDOS,
  type DiaSemana,
} from '../../territorio/models/territorio.model.js';
import { ESTADOS_OPERATIVOS_HITO, type EstadoOperativoHito } from '../models/hito.model.js';
import { transformarBooleanoQuery, UbicacionHitoDto } from './ubicacion.dto.js';

export const SORT_HITOS_VALIDOS = [
  'nombre',
  'parroquia',
  'municipio',
  'estado',
  'estadoOperativo',
  'elevacion',
  'id',
] as const;

export type SortHito = (typeof SORT_HITOS_VALIDOS)[number];

export class HorarioHitoDto {
  @IsBoolean({ message: 'diaEspecial debe ser un valor booleano.' })
  diaEspecial!: boolean;

  @ValidateIf((o: HorarioHitoDto) => !o.diaEspecial)
  @IsIn(DIAS_SEMANA_VALIDOS, {
    message: 'RR-03: El día de la semana debe ser lunes, martes, miércoles, jueves, viernes, sábado o domingo.',
  })
  diaSemana?: DiaSemana;

  @ValidateIf((o: HorarioHitoDto) => o.diaEspecial)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'RR-07: Los horarios de día especial requieren fecha en formato YYYY-MM-DD.',
  })
  fecha?: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora de apertura debe tener formato HH:mm (24h).',
  })
  horaApertura!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora de cierre debe tener formato HH:mm (24h).',
  })
  horaCierre!: string;
}

export class CrearHitoDto {
  @Type(() => Number)
  @IsInt({ message: 'La parroquia debe ser un identificador entero válido.' })
  @Min(1, { message: 'La parroquia debe ser un identificador entero positivo.' })
  idParroquia!: number;

  @IsString({ message: 'El nombre del hito debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre del hito es obligatorio.' })
  @MaxLength(150, { message: 'El nombre del hito no puede superar 150 caracteres.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  nombre!: string;

  @IsOptional()
  @IsString({ message: 'La descripción debe ser una cadena de texto.' })
  descripcion?: string | null;

  @IsOptional()
  @IsIn(ESTADOS_OPERATIVOS_HITO, {
    message:
      'RR-04: El estado operativo debe ser disponible, en restauración, clausurado temporalmente o cerrado permanentemente.',
  })
  estadoOperativo?: EstadoOperativoHito;

  @IsBoolean({ message: 'libreAcceso debe ser un valor booleano.' })
  libreAcceso!: boolean;

  @IsArray({ message: 'RR-06: Las categorías deben enviarse como una lista.' })
  @ArrayMinSize(1, {
    message: 'RR-06: Todo hito debe tener al menos una categoría temática.',
  })
  @IsString({ each: true, message: 'Cada categoría debe ser texto.' })
  @IsNotEmpty({ each: true, message: 'Ninguna categoría puede estar vacía.' })
  @MaxLength(50, { each: true, message: 'Cada categoría admite máximo 50 caracteres.' })
  categorias!: string[];

  @ValidateNested()
  @Type(() => UbicacionHitoDto)
  ubicacion!: UbicacionHitoDto;

  @IsOptional()
  @IsArray({ message: 'horarios debe ser un arreglo.' })
  @ValidateNested({ each: true })
  @Type(() => HorarioHitoDto)
  horarios?: HorarioHitoDto[];
}

export class ActualizarHitoDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La parroquia debe ser un identificador entero válido.' })
  @Min(1, { message: 'La parroquia debe ser un identificador entero positivo.' })
  idParroquia?: number;

  @IsOptional()
  @IsString({ message: 'El nombre del hito debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre del hito no puede quedar vacío.' })
  @MaxLength(150, { message: 'El nombre del hito no puede superar 150 caracteres.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  nombre?: string;

  @IsOptional()
  @IsString({ message: 'La descripción debe ser una cadena de texto.' })
  descripcion?: string | null;

  @IsOptional()
  @IsIn(ESTADOS_OPERATIVOS_HITO, {
    message:
      'RR-04: El estado operativo debe ser disponible, en restauración, clausurado temporalmente o cerrado permanentemente.',
  })
  estadoOperativo?: EstadoOperativoHito;

  @IsOptional()
  @IsBoolean({ message: 'libreAcceso debe ser un valor booleano.' })
  libreAcceso?: boolean;

  @IsOptional()
  @IsArray({ message: 'RR-06: Las categorías deben enviarse como una lista.' })
  @ArrayMinSize(1, {
    message: 'RR-06: Todo hito debe tener al menos una categoría temática.',
  })
  @IsString({ each: true, message: 'Cada categoría debe ser texto.' })
  @IsNotEmpty({ each: true, message: 'Ninguna categoría puede estar vacía.' })
  @MaxLength(50, { each: true, message: 'Cada categoría admite máximo 50 caracteres.' })
  categorias?: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => UbicacionHitoDto)
  ubicacion?: UbicacionHitoDto;

  @IsOptional()
  @IsArray({ message: 'horarios debe ser un arreglo.' })
  @ValidateNested({ each: true })
  @Type(() => HorarioHitoDto)
  horarios?: HorarioHitoDto[];
}

export class CambiarEstadoHitoDto {
  @IsIn(ESTADOS_OPERATIVOS_HITO, {
    message:
      'RR-04: El estado operativo debe ser disponible, en restauración, clausurado temporalmente o cerrado permanentemente.',
  })
  estadoOperativo!: EstadoOperativoHito;
}

export class ConsultarHitosDto extends PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEstado?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idMunicipio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idParroquia?: number;

  @IsOptional()
  @IsIn(ESTADOS_OPERATIVOS_HITO, {
    message: 'El estado operativo indicado no es válido.',
  })
  estadoOperativo?: EstadoOperativoHito;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  categoria?: string;

  @IsOptional()
  @Transform(transformarBooleanoQuery)
  @IsBoolean({ message: 'El parámetro libreAcceso debe ser true o false.' })
  libreAcceso?: boolean;

  @IsOptional()
  @IsIn(['mia'], { message: 'El parámetro competencia solo admite el valor mia.' })
  competencia?: 'mia';

  @IsOptional()
  @IsIn(SORT_HITOS_VALIDOS, {
    message:
      'sortBy debe ser nombre, parroquia, municipio, estado, estadoOperativo, elevacion o id.',
  })
  declare sortBy?: SortHito;
}

export class ConsultarCategoriasHitoDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEstado?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idMunicipio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idParroquia?: number;
}

export class VerificarNombreHitoDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idParroquia!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  nombre!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  excluirIdHito?: number;
}

export class ConsultarMismaCoordenadaDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(-90)
  @Max(90)
  latitud!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(-180)
  @Max(180)
  longitud!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  excluirIdHito?: number;
}
