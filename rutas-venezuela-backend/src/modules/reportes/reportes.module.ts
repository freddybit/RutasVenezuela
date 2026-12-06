import { Module } from '@nestjs/common';
import { MonitoreoInfraestructuraController } from './controllers/monitoreo-infraestructura.controller.js';
import { MonitoreoInfraestructuraService } from './services/monitoreo-infraestructura.service.js';
import { ReportesCoberturaController } from './controllers/reportes-cobertura.controller.js';
import { ReportesController } from './controllers/reportes.controller.js';
import { ReportesCoberturaService } from './services/reportes-cobertura.service.js';
import { ReportesService } from './services/reportes.service.js';

@Module({
  controllers: [ReportesController, ReportesCoberturaController, MonitoreoInfraestructuraController],
  providers: [ReportesService, ReportesCoberturaService, MonitoreoInfraestructuraService],
  exports: [ReportesService, ReportesCoberturaService],
})
export class ReportesModule {}
