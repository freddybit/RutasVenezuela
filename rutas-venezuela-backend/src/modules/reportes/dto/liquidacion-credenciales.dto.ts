import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Matches, Min } from 'class-validator';

export class ConsultarLiquidacionCredencialesDto {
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
  idHito?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idExperiencia?: number;
}
