import { Module } from '@nestjs/common';
import { IncidenciasController } from './controllers/incidencias.controller.js';
import { IncidenciasService } from './services/incidencias.service.js';

@Module({
  controllers: [IncidenciasController],
  providers: [IncidenciasService],
  exports: [IncidenciasService],
})
export class IncidenciasModule {}
