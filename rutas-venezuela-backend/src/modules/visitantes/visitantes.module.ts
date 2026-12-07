import { Module } from '@nestjs/common';
import { VisitantesController } from './controllers/visitantes.controller.js';
import { VisitantesService } from './services/visitantes.service.js';

@Module({
  controllers: [VisitantesController],
  providers: [VisitantesService],
  exports: [VisitantesService],
})
export class VisitantesModule {}
