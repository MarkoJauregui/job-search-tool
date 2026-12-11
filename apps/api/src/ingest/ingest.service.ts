import { Injectable, Logger } from '@nestjs/common';
import { AshbyIngestService } from './ashby/ashby-ingest.service.js';
import { ASHBY_SOURCE } from './ashby/ashby.mapper.js';
import { GetOnBoardIngestService } from './getonboard/getonboard-ingest.service.js';
import { GETONBOARD_SOURCE } from './getonboard/getonboard.mapper.js';
import { HimalayasIngestService } from './himalayas/himalayas-ingest.service.js';
import { HIMALAYAS_SOURCE } from './himalayas/himalayas.mapper.js';
import { failedResult, type IngestResult } from './ingest-result.js';

interface Source {
  name: string;
  ingest: () => Promise<IngestResult[]>;
}

@Injectable()
export class IngestService {
  private readonly logger = new Logger(IngestService.name);
  // A new source goes in this list, and in the module's providers.
  private readonly sources: Source[];

  constructor(
    ashby: AshbyIngestService,
    getOnBoard: GetOnBoardIngestService,
    himalayas: HimalayasIngestService,
  ) {
    this.sources = [
      { name: ASHBY_SOURCE, ingest: () => ashby.ingestAll() },
      { name: GETONBOARD_SOURCE, ingest: () => getOnBoard.ingestAll() },
      { name: HIMALAYAS_SOURCE, ingest: () => himalayas.ingestAll() },
    ];
  }

  async ingestAll(): Promise<IngestResult[]> {
    const results: IngestResult[] = [];
    for (const source of this.sources) {
      try {
        results.push(...(await source.ingest()));
      } catch (error) {
        // Each source already reports its own failed boards as rows. This is
        // for anything it didn't catch: it still shouldn't stop the next one.
        const result = failedResult(source.name, '(all)', error);
        this.logger.error(`${source.name}: ${result.error}`);
        results.push(result);
      }
    }
    return results;
  }
}
