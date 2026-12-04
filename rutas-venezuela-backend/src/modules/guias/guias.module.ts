import { Module } from '@nestjs/common';
import { GuiasController } from './controllers/guias.controller.js';
import { GuiasService } from './services/guias.service.js';

@Module({
  controllers: [GuiasController],
  providers: [GuiasService],
  exports: [GuiasService],
})
export class GuiasModule {}
