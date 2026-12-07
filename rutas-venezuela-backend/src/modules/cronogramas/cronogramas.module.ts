import { Module } from '@nestjs/common';
import { HitosModule } from '../hitos/hitos.module.js';
import { ActividadesController } from './controllers/actividades.controller.js';
import { CronogramasController } from './controllers/cronogramas.controller.js';
import { HitoCronogramasController } from './controllers/hito-cronogramas.controller.js';
import { ActividadesService } from './services/actividades.service.js';
import { CronogramasService } from './services/cronogramas.service.js';
import { VigenciaCronogramasService } from './services/vigencia-cronogramas.service.js';

@Module({
  imports: [HitosModule],
  controllers: [HitoCronogramasController, CronogramasController, ActividadesController],
  providers: [CronogramasService, ActividadesService, VigenciaCronogramasService],
  exports: [CronogramasService, ActividadesService, VigenciaCronogramasService],
})
export class CronogramasModule {}
