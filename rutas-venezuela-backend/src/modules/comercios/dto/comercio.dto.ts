import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import { UbicacionHitoDto } from '../../hitos/dto/ubicacion.dto.js';
import { CrearHorarioDto } from '../../territorio/dto/horario.dto.js';
import { DIAS_SEMANA_VALIDOS, type DiaSemana } from '../../territorio/models/territorio.model.js';

export const SORT_COMERCIOS_VALIDOS = [
  'razonSocial',
  'rif',
  'categoriaComercial',
  'aforo',
  'totalHorarios',
  'id',
] as const;

export type SortComercio = (typeof SORT_COMERCIOS_VALIDOS)[number];

/** Consulta paginada y con filtros avanzados para el directorio de comercios (`[REQ-24]`). */
export class ConsultarComerciosDto extends PaginacionDto {
  @IsOptional()
  @IsString({ message: 'categoriaComercial debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  categoriaComercial?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(DIAS_SEMANA_VALIDOS, {
    message:
      'diaSemana debe ser uno de: lunes, martes, miércoles, jueves, viernes, sábado, domingo.',
  })
  diaSemana?: DiaSemana;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'aforoMin debe ser un número entero.' })
  @Min(1, { message: 'aforoMin debe ser al menos 1.' })
  aforoMin?: number;

  @IsOptional()
  @IsIn(SORT_COMERCIOS_VALIDOS, {
    message: 'sortBy debe ser razonSocial, rif, categoriaComercial, aforo, totalHorarios o id.',
  })
  override sortBy?: SortComercio = 'razonSocial';
}

/** Cuerpo para registrar un comercio aliado con su perfil, ubicación 3D y horarios (`[REQ-24]`). */
export class CrearComercioDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'El RIF debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'El RIF es obligatorio.' })
  @MaxLength(15, { message: 'El RIF no puede exceder 15 caracteres.' })
  rif!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La razón social debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La razón social es obligatoria.' })
  @MaxLength(150, { message: 'La razón social no puede exceder 150 caracteres.' })
  razonSocial!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'La categoría comercial debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La categoría comercial es obligatoria.' })
  @MaxLength(50, { message: 'La categoría comercial no puede exceder 50 caracteres.' })
  categoriaComercial!: string;

  @Type(() => Number)
  @IsInt({ message: 'RR-58: El aforo debe ser un número entero.' })
  @Min(1, { message: 'RR-58: El aforo del comercio debe ser de al menos 1 persona.' })
  @Max(999999, { message: 'El aforo no puede superar 999999 personas.' })
  aforo!: number;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El permiso sanitario debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'El permiso sanitario es obligatorio.' })
  @MaxLength(30, { message: 'El permiso sanitario no puede exceder 30 caracteres.' })
  permisoSanitario!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La cuenta bancaria debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La cuenta bancaria es obligatoria.' })
  @MaxLength(20, { message: 'La cuenta bancaria no puede exceder 20 caracteres.' })
  cuentaBancaria!: string;

  @IsString({ message: 'La contraseña debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La contraseña de acceso es obligatoria.' })
  @MaxLength(50, { message: 'La contraseña no puede exceder 50 caracteres.' })
  contrasena!: string;

  @ValidateNested()
  @Type(() => UbicacionHitoDto)
  ubicacion!: UbicacionHitoDto;

  @IsOptional()
  @IsArray({ message: 'horarios debe ser un arreglo de franjas horarias.' })
  @ValidateNested({ each: true })
  @Type(() => CrearHorarioDto)
  horarios?: CrearHorarioDto[];
}

/** Cuerpo para actualizar datos editables de un comercio aliado (`rif` inmutable). */
export class ActualizarComercioDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La razón social debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La razón social no puede quedar vacía.' })
  @MaxLength(150, { message: 'La razón social no puede exceder 150 caracteres.' })
  razonSocial?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'La categoría comercial debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La categoría comercial no puede quedar vacía.' })
  @MaxLength(50, { message: 'La categoría comercial no puede exceder 50 caracteres.' })
  categoriaComercial?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'RR-58: El aforo debe ser un número entero.' })
  @Min(1, { message: 'RR-58: El aforo del comercio debe ser de al menos 1 persona.' })
  @Max(999999, { message: 'El aforo no puede superar 999999 personas.' })
  aforo?: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El permiso sanitario debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'El permiso sanitario no puede quedar vacío.' })
  @MaxLength(30, { message: 'El permiso sanitario no puede exceder 30 caracteres.' })
  permisoSanitario?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La cuenta bancaria debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La cuenta bancaria no puede quedar vacía.' })
  @MaxLength(20, { message: 'La cuenta bancaria no puede exceder 20 caracteres.' })
  cuentaBancaria?: string;

  @IsOptional()
  @IsString({ message: 'La contraseña debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Si indicas una nueva contraseña, no puede estar vacía.' })
  @MaxLength(50, { message: 'La contraseña no puede exceder 50 caracteres.' })
  contrasena?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => UbicacionHitoDto)
  ubicacion?: UbicacionHitoDto;

  @IsOptional()
  @IsArray({ message: 'horarios debe ser un arreglo de franjas horarias.' })
  @ValidateNested({ each: true })
  @Type(() => CrearHorarioDto)
  horarios?: CrearHorarioDto[];
}

/** Cuerpo para auto-edición acotada del comercio autenticado (`/mi-comercio`). */
export class ActualizarMiComercioDto extends ActualizarComercioDto {}

/** Sincronización completa de horarios comerciales (`disponible`, `[REQ-24]`). */
export class SincronizarHorariosComercioDto {
  @IsArray({ message: 'horarios debe ser un arreglo de franjas horarias.' })
  @ValidateNested({ each: true })
  @Type(() => CrearHorarioDto)
  horarios!: CrearHorarioDto[];
}
