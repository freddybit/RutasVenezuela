import { Module } from '@nestjs/common';
import { ResenasController } from './controllers/resenas.controller.js';
import { ResenasService } from './services/resenas.service.js';

@Module({
  controllers: [ResenasController],
  providers: [ResenasService],
  exports: [ResenasService],
})
export class ResenasModule {}
