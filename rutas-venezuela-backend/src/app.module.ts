import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { createTypeOrmOptions } from './config/typeorm.config.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { EntesModule } from './modules/entes/entes.module.js';
import { TerritorioModule } from './modules/territorio/territorio.module.js';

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
    TerritorioModule,
    EntesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
