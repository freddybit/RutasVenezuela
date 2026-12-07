import { Module } from '@nestjs/common';
import { EstadosController } from './controllers/estados.controller.js';
import { HorariosController } from './controllers/horarios.controller.js';
import { MunicipiosController } from './controllers/municipios.controller.js';
import { ParroquiasController } from './controllers/parroquias.controller.js';
import { HorariosService } from './services/horarios.service.js';
import { TerritorioService } from './services/territorio.service.js';

@Module({
  controllers: [
    EstadosController,
    MunicipiosController,
    ParroquiasController,
    HorariosController,
  ],
  providers: [TerritorioService, HorariosService],
  exports: [TerritorioService, HorariosService],
})
export class TerritorioModule {}
