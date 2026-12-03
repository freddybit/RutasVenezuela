import type { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * Construye la configuración de TypeORM desde variables de entorno.
 * `synchronize` permanece siempre en `false` porque el esquema vive en `sql/`.
 */
export function createTypeOrmOptions(configService: ConfigService): TypeOrmModuleOptions {
  const useSsl = configService.get<string>('DB_SSL', 'true') === 'true';
  const logging = configService.get<string>('DB_LOGGING', 'false') === 'true';

  return {
    type: 'postgres',
    host: configService.get<string>('DB_HOST', 'localhost'),
    port: Number(configService.get<string>('DB_PORT', '5432')),
    username: configService.get<string>('DB_USERNAME', 'postgres'),
    password: configService.get<string>('DB_PASSWORD', 'postgres'),
    database: configService.get<string>('DB_NAME', 'rutas_venezuela'),
    autoLoadEntities: true,
    synchronize: false,
    logging,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    extra: {
      max: 10,
      connectionTimeoutMillis: 15_000,
      idleTimeoutMillis: 30_000,
      keepAlive: true,
    },
  };
}
