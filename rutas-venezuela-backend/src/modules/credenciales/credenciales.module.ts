import { Module } from '@nestjs/common';
import { CredencialesController } from './controllers/credenciales.controller.js';
import { CredencialesService } from './services/credenciales.service.js';

@Module({
  controllers: [CredencialesController],
  providers: [CredencialesService],
  exports: [CredencialesService],
})
export class CredencialesModule {}
