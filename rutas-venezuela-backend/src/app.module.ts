import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { createTypeOrmOptions } from './config/typeorm.config.js';
import { AdministradoresModule } from './modules/administradores/administradores.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ComerciosModule } from './modules/comercios/comercios.module.js';
import { CredencialesModule } from './modules/credenciales/credenciales.module.js';
import { CronogramasModule } from './modules/cronogramas/cronogramas.module.js';
import { EntesModule } from './modules/entes/entes.module.js';
import { ExperienciasModule } from './modules/experiencias/experiencias.module.js';
import { GuiasModule } from './modules/guias/guias.module.js';
import { HitosModule } from './modules/hitos/hitos.module.js';
import { IncidenciasModule } from './modules/incidencias/incidencias.module.js';
import { ParadasModule } from './modules/paradas/paradas.module.js';
import { PasaporteModule } from './modules/pasaporte/pasaporte.module.js';
import { RealidadAumentadaModule } from './modules/realidad-aumentada/realidad-aumentada.module.js';
import { ReportesModule } from './modules/reportes/reportes.module.js';
import { ResenasModule } from './modules/resenas/resenas.module.js';
import { RutasModule } from './modules/rutas/rutas.module.js';
import { TerritorioModule } from './modules/territorio/territorio.module.js';
import { ViasModule } from './modules/vias/vias.module.js';
import { VisitantesModule } from './modules/visitantes/visitantes.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createTypeOrmOptions,
    }),
    AuthModule,
    AdministradoresModule,
    TerritorioModule,
    EntesModule,
    HitosModule,
    CronogramasModule,
    VisitantesModule,
    ViasModule,
    ParadasModule,
    PasaporteModule,
    GuiasModule,
    ComerciosModule,
    ExperienciasModule,
    IncidenciasModule,
    RutasModule,
    CredencialesModule,
    ResenasModule,
    ReportesModule,
    RealidadAumentadaModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
