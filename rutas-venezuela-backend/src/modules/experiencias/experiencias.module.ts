import { Module } from '@nestjs/common';
import { ExperienciasController } from './controllers/experiencias.controller.js';
import { ExperienciasService } from './services/experiencias.service.js';

@Module({
  controllers: [ExperienciasController],
  providers: [ExperienciasService],
  exports: [ExperienciasService],
})
export class ExperienciasModule {}
