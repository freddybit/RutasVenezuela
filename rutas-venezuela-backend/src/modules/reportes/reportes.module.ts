import { Module } from '@nestjs/common';
import { ReportesCoberturaController } from './controllers/reportes-cobertura.controller.js';
import { ReportesController } from './controllers/reportes.controller.js';
import { ReportesCoberturaService } from './services/reportes-cobertura.service.js';
import { ReportesService } from './services/reportes.service.js';

@Module({
  controllers: [ReportesController, ReportesCoberturaController],
  providers: [ReportesService, ReportesCoberturaService],
  exports: [ReportesService, ReportesCoberturaService],
})
export class ReportesModule {}
