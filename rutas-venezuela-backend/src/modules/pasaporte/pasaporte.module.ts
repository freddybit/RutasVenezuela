import { Module } from '@nestjs/common';
import { PasaporteController } from './controllers/pasaporte.controller.js';
import { PasaporteService } from './services/pasaporte.service.js';

@Module({
  controllers: [PasaporteController],
  providers: [PasaporteService],
  exports: [PasaporteService],
})
export class PasaporteModule {}
