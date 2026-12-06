import { Module } from '@nestjs/common';
import { TerritorioModule } from '../territorio/territorio.module.js';
import { ParadasController } from './paradas.controller.js';
import { ParadasService } from './paradas.service.js';

@Module({
  imports: [TerritorioModule],
  controllers: [ParadasController],
  providers: [ParadasService],
})
export class ParadasModule {}
