import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';

export const SORT_GUIAS_VALIDOS = [
  'rtn',
  'codigoLicencia',
  'acreditacion',
  'aniosTrayectoria',
  'tarifaHoraria',
  'totalRutas',
  'id',
] as const;

export type SortGuia = (typeof SORT_GUIAS_VALIDOS)[number];

/** Consulta paginada y con filtros avanzados para el directorio de guías (`[REQ-23]`). */
export class ConsultarGuiasDto extends PaginacionDto {
  @IsOptional()
  @IsString({ message: 'especialidad debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  especialidad?: string;

  @IsOptional()
  @IsString({ message: 'idioma debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  idioma?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idEstado debe ser un entero positivo.' })
  @Min(1, { message: 'idEstado debe ser mayor o igual a 1.' })
  idEstado?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idMunicipio debe ser un entero positivo.' })
  @Min(1, { message: 'idMunicipio debe ser mayor o igual a 1.' })
  idMunicipio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idRuta debe ser un entero positivo.' })
  @Min(1, { message: 'idRuta debe ser mayor o igual a 1.' })
  idRuta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'tarifaMin debe ser un número válido.' })
  @Min(0, { message: 'tarifaMin no puede ser negativa.' })
  tarifaMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'tarifaMax debe ser un número válido.' })
  @Min(0, { message: 'tarifaMax no puede ser negativa.' })
  tarifaMax?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'aniosMin debe ser un número entero no negativo.' })
  @Min(0, { message: 'aniosMin no puede ser negativo.' })
  aniosMin?: number;

  @IsOptional()
  @IsIn(SORT_GUIAS_VALIDOS, {
    message:
      'sortBy debe ser rtn, codigoLicencia, acreditacion, aniosTrayectoria, tarifaHoraria, totalRutas o id.',
  })
  override sortBy?: SortGuia = 'rtn';
}

/** Cuerpo para registrar un guía turístico con su perfil y atributos multivaluados (`[REQ-23]`). */
export class CrearGuiaDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El RTN debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'El RTN es obligatorio.' })
  @MaxLength(20, { message: 'El RTN no puede exceder 20 caracteres.' })
  rtn!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El código de licencia debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'El código de licencia es obligatorio.' })
  @MaxLength(20, { message: 'El código de licencia no puede exceder 20 caracteres.' })
  codigoLicencia!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La acreditación debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La acreditación es obligatoria.' })
  @MaxLength(100, { message: 'La acreditación no puede exceder 100 caracteres.' })
  acreditacion!: string;

  @Type(() => Number)
  @IsInt({ message: 'RR-56: Los años de trayectoria deben ser un número entero.' })
  @Min(0, { message: 'RR-56: Los años de trayectoria no pueden ser negativos.' })
  @Max(999, { message: 'Los años de trayectoria no pueden exceder 999.' })
  aniosTrayectoria!: number;

  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'RR-56: La tarifa horaria debe ser un número con hasta 2 decimales.' },
  )
  @Min(0, { message: 'RR-56: La tarifa horaria no puede ser negativa.' })
  tarifaHoraria!: number;

  @IsString({ message: 'La contraseña debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La contraseña de acceso es obligatoria.' })
  @MaxLength(50, { message: 'La contraseña no puede exceder 50 caracteres.' })
  contrasena!: string;

  @IsOptional()
  @IsArray({ message: 'especialidades debe ser un arreglo de textos.' })
  @IsString({ each: true, message: 'Cada especialidad debe ser texto.' })
  @IsNotEmpty({ each: true, message: 'Las especialidades no pueden estar vacías.' })
  @MaxLength(60, { each: true, message: 'Cada especialidad admite máximo 60 caracteres.' })
  especialidades?: string[];

  @IsOptional()
  @IsArray({ message: 'idiomas debe ser un arreglo de textos.' })
  @IsString({ each: true, message: 'Cada idioma debe ser texto.' })
  @IsNotEmpty({ each: true, message: 'Los idiomas no pueden estar vacíos.' })
  @MaxLength(40, { each: true, message: 'Cada idioma admite máximo 40 caracteres.' })
  idiomas?: string[];

  @IsOptional()
  @IsArray({ message: 'municipiosIds debe ser un arreglo de identificadores.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada municipio debe ser un entero positivo.' })
  @Min(1, { each: true, message: 'Cada municipio debe ser mayor o igual a 1.' })
  @ArrayUnique({ message: 'No repitas municipios en la lista.' })
  municipiosIds?: number[];

  @IsOptional()
  @IsArray({ message: 'rutasIds debe ser un arreglo de identificadores.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada ruta debe ser un entero positivo.' })
  @Min(1, { each: true, message: 'Cada ruta debe ser mayor o igual a 1.' })
  @ArrayUnique({ message: 'No repitas rutas en la lista.' })
  rutasIds?: number[];
}

/** Cuerpo base para actualizar datos editables de un guía (`rtn` y `codigoLicencia` inmutables). */
export class ActualizarGuiaDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La acreditación debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La acreditación no puede quedar vacía.' })
  @MaxLength(100, { message: 'La acreditación no puede exceder 100 caracteres.' })
  acreditacion?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'RR-56: Los años de trayectoria deben ser un número entero.' })
  @Min(0, { message: 'RR-56: Los años de trayectoria no pueden ser negativos.' })
  @Max(999, { message: 'Los años de trayectoria no pueden exceder 999.' })
  aniosTrayectoria?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'RR-56: La tarifa horaria debe ser un número con hasta 2 decimales.' },
  )
  @Min(0, { message: 'RR-56: La tarifa horaria no puede ser negativa.' })
  tarifaHoraria?: number;

  @IsOptional()
  @IsString({ message: 'La contraseña debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Si indicas una nueva contraseña, no puede estar vacía.' })
  @MaxLength(50, { message: 'La contraseña no puede exceder 50 caracteres.' })
  contrasena?: string;

  @IsOptional()
  @IsArray({ message: 'especialidades debe ser un arreglo de textos.' })
  @IsString({ each: true, message: 'Cada especialidad debe ser texto.' })
  @IsNotEmpty({ each: true, message: 'Las especialidades no pueden estar vacías.' })
  @MaxLength(60, { each: true, message: 'Cada especialidad admite máximo 60 caracteres.' })
  especialidades?: string[];

  @IsOptional()
  @IsArray({ message: 'idiomas debe ser un arreglo de textos.' })
  @IsString({ each: true, message: 'Cada idioma debe ser texto.' })
  @IsNotEmpty({ each: true, message: 'Los idiomas no pueden estar vacíos.' })
  @MaxLength(40, { each: true, message: 'Cada idioma admite máximo 40 caracteres.' })
  idiomas?: string[];

  @IsOptional()
  @IsArray({ message: 'municipiosIds debe ser un arreglo de identificadores.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada municipio debe ser un entero positivo.' })
  @Min(1, { each: true, message: 'Cada municipio debe ser mayor o igual a 1.' })
  @ArrayUnique({ message: 'No repitas municipios en la lista.' })
  municipiosIds?: number[];
}

/** Cuerpo para auto-edición acotada del guía autenticado (`/mi-guia`). */
export class ActualizarMiGuiaDto extends ActualizarGuiaDto {}

/** Sincronización completa de rutas asignadas (`sirve`, `[REQ-09]`). */
export class SincronizarRutasGuiaDto {
  @IsArray({ message: 'rutasIds debe ser un arreglo de identificadores.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada ruta debe ser un entero positivo.' })
  @Min(1, { each: true, message: 'Cada ruta debe ser mayor o igual a 1.' })
  @ArrayUnique({ message: 'No repitas rutas en la lista.' })
  rutasIds!: number[];
}

/** Adscripción individual de un guía a una ruta fija activa (`sirve`, `[REQ-09]`). */
export class AdscribirRutaGuiaDto {
  @Type(() => Number)
  @IsInt({ message: 'idRuta debe ser un entero positivo.' })
  @Min(1, { message: 'idRuta debe ser mayor o igual a 1.' })
  idRuta!: number;
}
