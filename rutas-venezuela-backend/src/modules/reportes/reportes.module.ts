import { ImpactoPatrimonialController } from './controllers/impacto-patrimonial.controller.js';
import { ImpactoPatrimonialService } from './services/impacto-patrimonial.service.js';
import { LiquidacionCredencialesController } from './controllers/liquidacion-credenciales.controller.js';
import { LiquidacionCredencialesService } from './services/liquidacion-credenciales.service.js';
import { Module } from '@nestjs/common';
import { MonitoreoInfraestructuraController } from './controllers/monitoreo-infraestructura.controller.js';
import { MonitoreoInfraestructuraService } from './services/monitoreo-infraestructura.service.js';
import { ReportesCoberturaController } from './controllers/reportes-cobertura.controller.js';
import { ReportesController } from './controllers/reportes.controller.js';
import { ReportesCoberturaService } from './services/reportes-cobertura.service.js';
import { ReportesService } from './services/reportes.service.js';

@Module({
  controllers: [
    ReportesController,
    ReportesCoberturaController,
    MonitoreoInfraestructuraController,
    ImpactoPatrimonialController,
    LiquidacionCredencialesController,
  ],
  providers: [
    ReportesService,
    ReportesCoberturaService,
    MonitoreoInfraestructuraService,
    ImpactoPatrimonialService,
    LiquidacionCredencialesService,
  ],
  exports: [ReportesService, ReportesCoberturaService],
})
export class ReportesModule {}
