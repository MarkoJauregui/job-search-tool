import { Module } from '@nestjs/common';
import { PostingsModule } from '../postings/postings.module.js';
import { AshbyIngestService } from './ashby/ashby-ingest.service.js';
import { AshbyClient } from './ashby/ashby.client.js';
import { GetOnBoardIngestService } from './getonboard/getonboard-ingest.service.js';
import { GetOnBoardClient } from './getonboard/getonboard.client.js';
import { HimalayasIngestService } from './himalayas/himalayas-ingest.service.js';
import { HimalayasClient } from './himalayas/himalayas.client.js';
import { IngestService } from './ingest.service.js';

@Module({
  imports: [PostingsModule],
  providers: [
    AshbyClient,
    AshbyIngestService,
    GetOnBoardClient,
    GetOnBoardIngestService,
    HimalayasClient,
    HimalayasIngestService,
    IngestService,
  ],
})
export class IngestModule {}
