import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module.js';
import { IngestModule } from './ingest/ingest.module.js';
import { PostingsModule } from './postings/postings.module.js';

@Module({
  imports: [
    // Loads apps/api/.env and makes ConfigService injectable everywhere.
    ConfigModule.forRoot({ isGlobal: true }),
    HealthModule,
    PostingsModule,
    IngestModule,
  ],
})
export class AppModule {}
