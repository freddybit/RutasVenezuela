import { Module } from '@nestjs/common';
import { ReportesController } from './controllers/reportes.controller.js';
import { ReportesService } from './services/reportes.service.js';

@Module({
  controllers: [ReportesController],
  providers: [ReportesService],
  exports: [ReportesService],
})
export class ReportesModule {}
