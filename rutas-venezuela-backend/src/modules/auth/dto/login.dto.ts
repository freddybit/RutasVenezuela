import { IsEnum, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { Rol } from '../../../common/enums/rol.enum.js';

/** Payload de inicio de sesión para los cinco actores de la plataforma (D-21, D-22). */
export class LoginDto {
  @IsEnum(Rol, { message: 'El rol indicado no es válido.' })
  rol!: Rol;

  @IsString({ message: 'El identificador debe ser texto.' })
  @IsNotEmpty({ message: 'El identificador es obligatorio.' })
  @MaxLength(50, { message: 'El identificador no puede superar los 50 caracteres.' })
  identificador!: string;

  @ValidateIf((dto: LoginDto) => dto.rol === Rol.GUIA)
  @IsString({ message: 'El código de licencia debe ser texto.' })
  @IsNotEmpty({ message: 'El código de licencia es obligatorio para el rol guía.' })
  @MaxLength(20, { message: 'El código de licencia no puede superar los 20 caracteres.' })
  codigoLicencia?: string;

  @IsString({ message: 'La contraseña debe ser texto.' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria.' })
  @MaxLength(50, { message: 'La contraseña no puede superar los 50 caracteres.' })
  contrasena!: string;
}
