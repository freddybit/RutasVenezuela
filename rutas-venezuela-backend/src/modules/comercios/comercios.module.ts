import { Module } from '@nestjs/common';
import { HitosModule } from '../hitos/hitos.module.js';
import { TerritorioModule } from '../territorio/territorio.module.js';
import { ComerciosController } from './controllers/comercios.controller.js';
import { ComerciosService } from './services/comercios.service.js';

@Module({
  imports: [TerritorioModule, HitosModule],
  controllers: [ComerciosController],
  providers: [ComerciosService],
  exports: [ComerciosService],
})
export class ComerciosModule {}
