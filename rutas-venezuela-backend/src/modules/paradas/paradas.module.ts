import { Module } from '@nestjs/common';
import { TerritorioModule } from '../territorio/territorio.module.js';
import { NodosSegurosController } from './nodos-seguros.controller.js';
import { NodosSegurosService } from './nodos-seguros.service.js';
import { ParadasController } from './paradas.controller.js';
import { ParadasService } from './paradas.service.js';

@Module({
  imports: [TerritorioModule],
  controllers: [ParadasController, NodosSegurosController],
  providers: [ParadasService, NodosSegurosService],
})
export class ParadasModule {}
