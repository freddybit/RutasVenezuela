import { Module } from '@nestjs/common';
import { ViasController } from './vias.controller.js';
import { ViasService } from './vias.service.js';

@Module({ controllers: [ViasController], providers: [ViasService] })
export class ViasModule {}
