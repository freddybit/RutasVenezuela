import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, Matches, Min } from 'class-validator';

import { FRANJAS, type Franja } from '../models/impacto-patrimonial.model.js';

export class ConsultarImpactoPatrimonialDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  inicio?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  fin?: string;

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
  idHito?: number;

  @IsOptional()
  @IsIn(FRANJAS)
  franja?: Franja;
}
