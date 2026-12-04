import { Module } from '@nestjs/common';
import { AdministradoresController } from './controllers/administradores.controller.js';
import { AdministradoresService } from './services/administradores.service.js';

@Module({
  controllers: [AdministradoresController],
  providers: [AdministradoresService],
})
export class AdministradoresModule {}
