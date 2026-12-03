import { Module } from '@nestjs/common';
import { EntesController } from './controllers/entes.controller.js';
import { EntesService } from './services/entes.service.js';

@Module({
  controllers: [EntesController],
  providers: [EntesService],
  exports: [EntesService],
})
export class EntesModule {}
