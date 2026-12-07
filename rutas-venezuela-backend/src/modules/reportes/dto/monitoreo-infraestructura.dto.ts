import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, Matches, Min } from 'class-validator';

export class ConsultarMonitoreoInfraestructuraDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  inicio?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  fin?: string;

  @IsOptional()
  @IsIn(['activo', 'preliminar'])
  estado?: 'activo' | 'preliminar';

  @IsOptional()
  @IsIn(['critica', 'media', 'baja'])
  severidad?: 'critica' | 'media' | 'baja';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idMunicipio?: number;
}
