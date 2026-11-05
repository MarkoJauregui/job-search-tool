import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module.js';
import { PostingsModule } from './postings/postings.module.js';

@Module({
  imports: [
    // Loads apps/api/.env and makes ConfigService injectable everywhere.
    ConfigModule.forRoot({ isGlobal: true }),
    HealthModule,
    PostingsModule,
  ],
})
export class AppModule {}
