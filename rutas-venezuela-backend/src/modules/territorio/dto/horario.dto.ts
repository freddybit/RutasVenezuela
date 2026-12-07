import { Transform } from 'class-transformer';
import { IsIn, IsOptional, Matches } from 'class-validator';
import { PaginacionDto } from '../../../common/dto/paginacion.dto.js';
import { DIAS_SEMANA_VALIDOS, type DiaSemana } from '../models/territorio.model.js';

export const SORT_HORARIOS = ['diaSemana', 'horaApertura', 'horaCierre', 'id'] as const;
export type SortHorario = (typeof SORT_HORARIOS)[number];

const REGEX_HORA_24 = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Parámetros de consulta paginada para el catálogo de horarios. */
export class ConsultarHorariosDto extends PaginacionDto {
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
  @IsIn(SORT_HORARIOS, {
    message: 'sortBy debe ser diaSemana, horaApertura, horaCierre o id.',
  })
  override sortBy?: SortHorario = 'diaSemana';
}

/** Cuerpo para crear un horario o reutilizarlo de forma idempotente (`[RR-03]`). */
export class CrearHorarioDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(DIAS_SEMANA_VALIDOS, {
    message:
      'El día de la semana debe ser lunes, martes, miércoles, jueves, viernes, sábado o domingo.',
  })
  diaSemana!: DiaSemana;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(REGEX_HORA_24, {
    message: 'La hora de apertura debe tener formato HH:mm (24h).',
  })
  horaApertura!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(REGEX_HORA_24, {
    message: 'La hora de cierre debe tener formato HH:mm (24h).',
  })
  horaCierre!: string;
}

/** Cuerpo para actualizar parcialmente un horario existente (`[RR-03]`). */
export class ActualizarHorarioDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(DIAS_SEMANA_VALIDOS, {
    message:
      'El día de la semana debe ser lunes, martes, miércoles, jueves, viernes, sábado o domingo.',
  })
  diaSemana?: DiaSemana;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(REGEX_HORA_24, {
    message: 'La hora de apertura debe tener formato HH:mm (24h).',
  })
  horaApertura?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(REGEX_HORA_24, {
    message: 'La hora de cierre debe tener formato HH:mm (24h).',
  })
  horaCierre?: string;
}
