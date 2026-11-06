import { Module } from '@nestjs/common';
import { PostingsModule } from '../postings/postings.module.js';
import { AshbyIngestService } from './ashby/ashby-ingest.service.js';
import { AshbyClient } from './ashby/ashby.client.js';

@Module({
  imports: [PostingsModule],
  providers: [AshbyClient, AshbyIngestService],
})
export class IngestModule {}
