import { Module } from '@nestjs/common';
import { TerritorioModule } from '../territorio/territorio.module.js';
import { HitosController } from './controllers/hitos.controller.js';
import { UbicacionesController } from './controllers/ubicaciones.controller.js';
import { HitosService } from './services/hitos.service.js';
import { UbicacionesService } from './services/ubicaciones.service.js';

@Module({
  imports: [TerritorioModule],
  controllers: [HitosController, UbicacionesController],
  providers: [HitosService, UbicacionesService],
  exports: [HitosService, UbicacionesService],
})
export class HitosModule {}
