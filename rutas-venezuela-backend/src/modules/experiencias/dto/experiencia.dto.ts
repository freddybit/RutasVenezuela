import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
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

export const SORT_EXPERIENCIAS_VALIDOS = [
  'fechaActivacion',
  'fechaVencimiento',
  'titulo',
  'precioTotal',
  'porcentajeDescuento',
  'cupoMaximoPorGrupo',
  'totalHitos',
  'id',
] as const;

export type SortExperiencia = (typeof SORT_EXPERIENCIAS_VALIDOS)[number];

export const SORT_PROMOCIONES_VIGENTES_VALIDOS = [
  'fechaVencimiento',
  'porcentajeDescuento',
  'precioTotal',
  'titulo',
  'fechaActivacion',
] as const;

export type SortPromocionVigente = (typeof SORT_PROMOCIONES_VIGENTES_VALIDOS)[number];

/** Consulta paginada y con filtros avanzados para el catálogo de experiencias (`[REQ-13]`..`[REQ-15]`). */
export class ConsultarExperienciasDto extends PaginacionDto {
  @IsOptional()
  @IsIn(['vigente', 'programada', 'vencida'], {
    message: 'vigencia debe ser vigente, programada o vencida.',
  })
  vigencia?: 'vigente' | 'programada' | 'vencida';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idRuta debe ser un entero positivo.' })
  @Min(1, { message: 'idRuta debe ser mayor o igual a 1.' })
  idRuta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idHito debe ser un entero positivo.' })
  @Min(1, { message: 'idHito debe ser mayor o igual a 1.' })
  idHito?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idComercio debe ser un entero positivo.' })
  @Min(1, { message: 'idComercio debe ser mayor o igual a 1.' })
  idComercio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idGuia debe ser un entero positivo.' })
  @Min(1, { message: 'idGuia debe ser mayor o igual a 1.' })
  idGuia?: number;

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
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'conDescuento debe ser true o false.' })
  conDescuento?: 'true' | 'false';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'soloMias debe ser true o false.' })
  soloMias?: 'true' | 'false';

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'precioMin debe ser un número válido.' })
  @Min(0, { message: 'precioMin no puede ser negativo.' })
  precioMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'precioMax debe ser un número válido.' })
  @Min(0, { message: 'precioMax no puede ser negativo.' })
  precioMax?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'cupoMin debe ser un entero positivo.' })
  @Min(1, { message: 'cupoMin debe ser mayor o igual a 1.' })
  cupoMin?: number;

  @IsOptional()
  @IsString({ message: 'codigoPromocional debe ser una cadena de texto.' })
  @MaxLength(30, { message: 'codigoPromocional no puede exceder 30 caracteres.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  codigoPromocional?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['mia'], { message: 'competencia debe ser mia.' })
  competencia?: 'mia';

  @IsOptional()
  @IsIn(SORT_EXPERIENCIAS_VALIDOS, {
    message:
      'sortBy debe ser fechaActivacion, fechaVencimiento, titulo, precioTotal, porcentajeDescuento, cupoMaximoPorGrupo, totalHitos o id.',
  })
  override sortBy?: SortExperiencia = 'fechaActivacion';
}

/** Consulta en tiempo real de promociones vigentes aplicables a ruta o hito (`[REQ-29]`). */
export class ConsultarPromocionesVigentesDto extends PaginacionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idRuta debe ser un entero positivo.' })
  @Min(1, { message: 'idRuta debe ser mayor o igual a 1.' })
  idRuta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'idHito debe ser un entero positivo.' })
  @Min(1, { message: 'idHito debe ser mayor o igual a 1.' })
  idHito?: number;

  @IsOptional()
  @IsString({ message: 'codigoPromocional debe ser una cadena de texto.' })
  @MaxLength(30, { message: 'codigoPromocional no puede exceder 30 caracteres.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  codigoPromocional?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], { message: 'soloMias debe ser true o false.' })
  soloMias?: 'true' | 'false';

  @IsOptional()
  @IsString({ message: 'fechaReferencia debe ser una fecha válida.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  fechaReferencia?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['mia'], { message: 'competencia debe ser mia.' })
  competencia?: 'mia';

  @IsOptional()
  @IsIn(SORT_PROMOCIONES_VIGENTES_VALIDOS, {
    message:
      'sortBy debe ser fechaVencimiento, porcentajeDescuento, precioTotal, titulo o fechaActivacion.',
  })
  override sortBy?: SortPromocionVigente = 'fechaVencimiento';
}

/** Cuerpo para registrar una experiencia turística promocional con sus hitos incluidos (`[REQ-13]`..`[REQ-15]`). */
export class CrearExperienciaDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El título debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'El título es obligatorio.' })
  @MaxLength(150, { message: 'El título no puede exceder 150 caracteres.' })
  titulo!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La fecha de activación debe ser una cadena de fecha.' })
  @IsNotEmpty({ message: 'La fecha de activación es obligatoria.' })
  fechaActivacion!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La fecha de vencimiento debe ser una cadena de fecha.' })
  @IsNotEmpty({ message: 'La fecha de vencimiento es obligatoria.' })
  fechaVencimiento!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsString({ message: 'La descripción debe ser una cadena de texto.' })
  @MaxLength(2000, { message: 'La descripción no puede exceder 2000 caracteres.' })
  descripcion?: string | null;

  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El precio total debe ser un número con hasta 2 decimales.' },
  )
  @Min(0, { message: 'El precio total no puede ser negativo.' })
  precioTotal!: number;

  @Type(() => Number)
  @IsInt({ message: 'RR-29: El cupo máximo por grupo debe ser un entero.' })
  @Min(1, { message: 'RR-29: El cupo máximo por grupo debe ser al menos 1 persona.' })
  @Max(9999, { message: 'El cupo máximo por grupo no puede exceder 9999 personas.' })
  cupoMaximoPorGrupo!: number;

  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'RR-29: El porcentaje de descuento debe ser un número con hasta 2 decimales.' },
  )
  @Min(0, { message: 'RR-29: El porcentaje de descuento no puede ser menor a 0%.' })
  @Max(100, { message: 'RR-29: El porcentaje de descuento no puede ser mayor a 100%.' })
  porcentajeDescuento!: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || null : value,
  )
  @IsString({ message: 'El código promocional debe ser una cadena de texto.' })
  @MaxLength(30, { message: 'El código promocional no puede exceder 30 caracteres.' })
  codigoPromocional?: string | null;

  @Type(() => Number)
  @IsInt({ message: 'La ruta turística debe ser un identificador entero.' })
  @Min(1, { message: 'La ruta turística debe ser mayor o igual a 1.' })
  idRutaTuristica!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El guía turístico debe ser un identificador entero.' })
  @Min(1, { message: 'El guía turístico debe ser mayor o igual a 1.' })
  idGuia?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El comercio aliado debe ser un identificador entero.' })
  @Min(1, { message: 'El comercio aliado debe ser mayor o igual a 1.' })
  idComercio?: number;

  @IsArray({ message: 'RR-28: Debe indicar un listado de hitos incluidos.' })
  @ArrayMinSize(1, { message: 'RR-28: Toda experiencia debe incluir al menos un hito.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada hito incluido debe ser un entero positivo.' })
  @Min(1, { each: true, message: 'Cada hito incluido debe ser mayor o igual a 1.' })
  hitosIds!: number[];
}

/** Cuerpo para actualizar una experiencia turística promocional (`[REQ-13]`..`[REQ-15]`). */
export class ActualizarExperienciaDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El título debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'El título no puede estar vacío.' })
  @MaxLength(150, { message: 'El título no puede exceder 150 caracteres.' })
  titulo?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La fecha de activación debe ser una cadena de fecha.' })
  @IsNotEmpty({ message: 'La fecha de activación no puede estar vacía.' })
  fechaActivacion?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La fecha de vencimiento debe ser una cadena de fecha.' })
  @IsNotEmpty({ message: 'La fecha de vencimiento no puede estar vacía.' })
  fechaVencimiento?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsString({ message: 'La descripción debe ser una cadena de texto.' })
  @MaxLength(2000, { message: 'La descripción no puede exceder 2000 caracteres.' })
  descripcion?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El precio total debe ser un número con hasta 2 decimales.' },
  )
  @Min(0, { message: 'El precio total no puede ser negativo.' })
  precioTotal?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'RR-29: El cupo máximo por grupo debe ser un entero.' })
  @Min(1, { message: 'RR-29: El cupo máximo por grupo debe ser al menos 1 persona.' })
  @Max(9999, { message: 'El cupo máximo por grupo no puede exceder 9999 personas.' })
  cupoMaximoPorGrupo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'RR-29: El porcentaje de descuento debe ser un número con hasta 2 decimales.' },
  )
  @Min(0, { message: 'RR-29: El porcentaje de descuento no puede ser menor a 0%.' })
  @Max(100, { message: 'RR-29: El porcentaje de descuento no puede ser mayor a 100%.' })
  porcentajeDescuento?: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || null : value,
  )
  @IsString({ message: 'El código promocional debe ser una cadena de texto.' })
  @MaxLength(30, { message: 'El código promocional no puede exceder 30 caracteres.' })
  codigoPromocional?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La ruta turística debe ser un identificador entero.' })
  @Min(1, { message: 'La ruta turística debe ser mayor o igual a 1.' })
  idRutaTuristica?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El guía turístico debe ser un identificador entero.' })
  @Min(1, { message: 'El guía turístico debe ser mayor o igual a 1.' })
  idGuia?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El comercio aliado debe ser un identificador entero.' })
  @Min(1, { message: 'El comercio aliado debe ser mayor o igual a 1.' })
  idComercio?: number;

  @IsOptional()
  @IsArray({ message: 'RR-28: Debe indicar un listado de hitos incluidos.' })
  @ArrayMinSize(1, { message: 'RR-28: Toda experiencia debe incluir al menos un hito.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Cada hito incluido debe ser un entero positivo.' })
  @Min(1, { each: true, message: 'Cada hito incluido debe ser mayor o igual a 1.' })
  hitosIds?: number[];
}
