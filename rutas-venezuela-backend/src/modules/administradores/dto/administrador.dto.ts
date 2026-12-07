import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';

const CAMPOS_ORDEN = ['cedulaPasaporte', 'nombre', 'apellido', 'correo', 'id'] as const;
export type OrdenAdministrador = (typeof CAMPOS_ORDEN)[number];

export class ConsultarAdministradoresDto extends PaginacionDto {
  @IsIn(CAMPOS_ORDEN, { message: 'La columna de ordenamiento es inválida.' })
  override sortBy: OrdenAdministrador = 'apellido';

  @IsOptional()
  @IsString()
  cedulaPasaporte?: string;

  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsString()
  apellido?: string;

  @IsOptional()
  @IsString()
  correo?: string;
}

function Texto(campo: string, longitud: number): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() : value,
    ),
    IsString({ message: `El campo ${campo} debe ser texto.` }),
    Matches(/\S/u, { message: `El campo ${campo} es obligatorio.` }),
    MaxLength(longitud, { message: `El campo ${campo} admite hasta ${longitud} caracteres.` }),
  );
}

function Clave(): PropertyDecorator {
  return applyDecorators(
    IsString({ message: 'La contraseña debe ser texto.' }),
    Matches(/\S/u, { message: 'La contraseña no puede estar vacía.' }),
    MaxLength(50, { message: 'La contraseña admite hasta 50 caracteres.' }),
  );
}

const presente = (_obj: unknown, valor: unknown): boolean => valor !== undefined;

export class CrearAdministradorDto {
  @Texto('cédula o pasaporte', 20)
  cedulaPasaporte!: string;

  @Texto('nombre', 50)
  nombre!: string;

  @Texto('apellido', 50)
  apellido!: string;

  @Texto('correo', 150)
  @IsEmail({}, { message: 'Ingrese un correo válido.' })
  correo!: string;

  @Clave()
  contrasena!: string;
}

export class ActualizarAdministradorDto {
  // El pipe global conserva campos decorados. Así se rechaza un intento de modificar el documento.
  @ValidateIf(presente)
  @IsIn([], { message: 'La cédula o pasaporte no se puede modificar.' })
  cedulaPasaporte?: never;

  @ValidateIf(presente)
  @Texto('nombre', 50)
  nombre?: string;

  @ValidateIf(presente)
  @Texto('apellido', 50)
  apellido?: string;

  @ValidateIf(presente)
  @Texto('correo', 150)
  @IsEmail({}, { message: 'Ingrese un correo válido.' })
  correo?: string;

  @ValidateIf(presente)
  @Clave()
  contrasena?: string;
}
