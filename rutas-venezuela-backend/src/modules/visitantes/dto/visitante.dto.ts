import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import {
  ESTADOS_CUENTA_VISITANTE,
  type EstadoCuentaVisitante,
  GRUPOS_SANGUINEOS,
  type GrupoSanguineo,
} from '../models/visitante.model.js';

export const SORT_VISITANTES = [
  'apellidos',
  'cedulaPasaporte',
  'paisOrigen',
  'estadoCuenta',
  'rango',
  'sellosValidos',
  'id',
] as const;
export type SortVisitante = (typeof SORT_VISITANTES)[number];

/** Parámetros de consulta paginada y filtrada para visitantes (`[REQ-22]`). */
export class ConsultarVisitantesDto extends PaginacionDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_CUENTA_VISITANTE, {
    message: 'estadoCuenta debe ser activo o inactivo.',
  })
  estadoCuenta?: EstadoCuentaVisitante;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsIn(GRUPOS_SANGUINEOS, {
    message: 'grupoSanguineo debe ser un grupo ABO/Rh válido (A+, A-, B+, B-, AB+, AB-, O+, O-).',
  })
  grupoSanguineo?: GrupoSanguineo;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['true', 'false'], {
    message: 'conAccesibilidad debe ser true o false.',
  })
  conAccesibilidad?: 'true' | 'false';

  @IsOptional()
  @IsIn(SORT_VISITANTES, {
    message:
      'sortBy debe ser apellidos, cedulaPasaporte, paisOrigen, estadoCuenta, rango, sellosValidos o id.',
  })
  override sortBy?: SortVisitante = 'apellidos';
}

/** Cuerpo para registrar un visitante (público `/registro` o administrativo). */
export class CrearVisitanteDto {
  @IsString({ message: 'La cédula o pasaporte debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'La cédula o pasaporte es obligatoria.' })
  @MaxLength(20, { message: 'La cédula o pasaporte no puede superar los 20 caracteres.' })
  cedulaPasaporte!: string;

  @IsString({ message: 'Los nombres deben ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'Los nombres son obligatorios.' })
  @MaxLength(100, { message: 'Los nombres no pueden superar los 100 caracteres.' })
  nombres!: string;

  @IsString({ message: 'Los apellidos deben ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'Los apellidos son obligatorios.' })
  @MaxLength(100, { message: 'Los apellidos no pueden superar los 100 caracteres.' })
  apellidos!: string;

  @IsString({ message: 'El país de origen debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El país de origen es obligatorio.' })
  @MaxLength(60, { message: 'El país de origen no puede superar los 60 caracteres.' })
  paisOrigen!: string;

  @IsString({ message: 'El idioma nativo debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El idioma nativo es obligatorio.' })
  @MaxLength(40, { message: 'El idioma nativo no puede superar los 40 caracteres.' })
  idiomaNativo!: string;

  @IsString({ message: 'El teléfono de emergencia debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El teléfono de emergencia es obligatorio.' })
  @MaxLength(20, { message: 'El teléfono de emergencia no puede superar los 20 caracteres.' })
  telefonoEmergencia!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsIn(GRUPOS_SANGUINEOS, {
    message: 'grupoSanguineo debe ser A+, A-, B+, B-, AB+, AB-, O+ u O-.',
  })
  grupoSanguineo!: GrupoSanguineo;

  @IsOptional()
  @IsString({ message: 'Las especificaciones de accesibilidad deben ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(1000, {
    message: 'Las especificaciones de accesibilidad no pueden superar los 1000 caracteres.',
  })
  especificacionesAccesibilidad?: string;

  @IsString({ message: 'La contraseña debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria.' })
  @MinLength(4, { message: 'La contraseña debe tener al menos 4 caracteres.' })
  @MaxLength(50, { message: 'La contraseña no puede superar los 50 caracteres.' })
  contrasena!: string;
}

/**
 * Actualización del propio perfil del visitante (`/perfil`).
 * No permite modificar `cedulaPasaporte`, `grupoSanguineo` ni `estadoCuenta`.
 */
export class ActualizarMiPerfilDto {
  @IsOptional()
  @IsString({ message: 'El país de origen debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El país de origen no puede quedar vacío.' })
  @MaxLength(60, { message: 'El país de origen no puede superar los 60 caracteres.' })
  paisOrigen?: string;

  @IsOptional()
  @IsString({ message: 'El idioma nativo debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El idioma nativo no puede quedar vacío.' })
  @MaxLength(40, { message: 'El idioma nativo no puede superar los 40 caracteres.' })
  idiomaNativo?: string;

  @IsOptional()
  @IsString({ message: 'El teléfono de emergencia debe ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El teléfono de emergencia no puede quedar vacío.' })
  @MaxLength(20, { message: 'El teléfono de emergencia no puede superar los 20 caracteres.' })
  telefonoEmergencia?: string;

  @IsOptional()
  @IsString({ message: 'Las especificaciones de accesibilidad deben ser texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(1000, {
    message: 'Las especificaciones de accesibilidad no pueden superar los 1000 caracteres.',
  })
  especificacionesAccesibilidad?: string | null;

  @IsOptional()
  @IsString({ message: 'La nueva contraseña debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La nueva contraseña no puede estar vacía.' })
  @MinLength(4, { message: 'La nueva contraseña debe tener al menos 4 caracteres.' })
  @MaxLength(50, { message: 'La nueva contraseña no puede superar los 50 caracteres.' })
  nuevaContrasena?: string;
}

/**
 * Actualización administrativa de la ficha de un visitante.
 * Excluye `cedulaPasaporte` y `estadoCuenta` (que usa `PATCH /:id/estado`).
 */
export class ActualizarVisitanteAdminDto extends ActualizarMiPerfilDto {
  @IsOptional()
  @IsString({ message: 'Los nombres deben ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'Los nombres no pueden quedar vacíos.' })
  @MaxLength(100, { message: 'Los nombres no pueden superar los 100 caracteres.' })
  nombres?: string;

  @IsOptional()
  @IsString({ message: 'Los apellidos deben ser una cadena de texto.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'Los apellidos no pueden quedar vacíos.' })
  @MaxLength(100, { message: 'Los apellidos no pueden superar los 100 caracteres.' })
  apellidos?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsIn(GRUPOS_SANGUINEOS, {
    message: 'grupoSanguineo debe ser A+, A-, B+, B-, AB+, AB-, O+ u O-.',
  })
  grupoSanguineo?: GrupoSanguineo;
}

/** Cambio de estado lógico de cuenta (`activo` / `inactivo`, sincronizado por `[RR-63]`). */
export class CambiarEstadoVisitanteDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(ESTADOS_CUENTA_VISITANTE, {
    message: 'estadoCuenta debe ser activo o inactivo.',
  })
  estadoCuenta!: EstadoCuentaVisitante;
}
