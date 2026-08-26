import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

export const getDatabaseConfig = (configService: ConfigService): TypeOrmModuleOptions => ({
  type: 'postgres',
  host: configService.get<string>('DB_HOST', 'localhost'),
  port: configService.get<number>('DB_PORT', 5432),
  username: configService.get<string>('DB_USERNAME', 'sigus_admin'),
  password: configService.get<string>('DB_PASSWORD', 'sigus_secret'),
  database: configService.get<string>('DB_DATABASE', 'sigus'),
  entities: [
    __dirname + '/../modules/users/entities/*.entity{.ts,.js}',
    __dirname + '/../modules/systems/entities/*.entity{.ts,.js}',
    __dirname + '/../modules/audit/entities/*.entity{.ts,.js}',
    __dirname + '/../modules/deactivations/entities/*.entity{.ts,.js}',
  ],
  synchronize: configService.get<string>('APP_ENV') === 'development',
  logging: configService.get<string>('APP_ENV') === 'development',
});
