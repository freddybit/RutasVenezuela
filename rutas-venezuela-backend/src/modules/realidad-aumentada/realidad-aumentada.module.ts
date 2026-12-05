import { Module } from '@nestjs/common';
import { RealidadAumentadaController } from './controllers/realidad-aumentada.controller.js';
import { RealidadAumentadaService } from './services/realidad-aumentada.service.js';

@Module({
  controllers: [RealidadAumentadaController],
  providers: [RealidadAumentadaService],
})
export class RealidadAumentadaModule {}
