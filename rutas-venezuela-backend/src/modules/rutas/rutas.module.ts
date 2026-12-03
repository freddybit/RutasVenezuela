import { Module } from '@nestjs/common';
import { RutasController } from './controllers/rutas.controller.js';
import { RutasService } from './services/rutas.service.js';

@Module({
  controllers: [RutasController],
  providers: [RutasService],
  exports: [RutasService],
})
export class RutasModule {}
