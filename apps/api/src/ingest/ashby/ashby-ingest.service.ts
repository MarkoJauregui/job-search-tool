import { Injectable, Logger } from '@nestjs/common';
import { PostingsService } from '../../postings/postings.service.js';
import { failedResult, type IngestResult } from '../ingest-result.js';
import { ASHBY_BOARDS, type AshbyBoard } from './ashby-boards.js';
import { AshbyClient } from './ashby.client.js';
import { ASHBY_SOURCE, mapAshbyJobs } from './ashby.mapper.js';

@Injectable()
export class AshbyIngestService {
  private readonly logger = new Logger(AshbyIngestService.name);

  constructor(
    private readonly client: AshbyClient,
    private readonly postings: PostingsService,
  ) {}

  async ingestAll(
    boards: readonly AshbyBoard[] = ASHBY_BOARDS,
  ): Promise<IngestResult[]> {
    const results: IngestResult[] = [];
    // One board at a time. It's a handful of requests, so no need to hit
    // Ashby in parallel.
    for (const board of boards) {
      results.push(await this.ingestBoard(board));
    }
    return results;
  }

  private async ingestBoard(board: AshbyBoard): Promise<IngestResult> {
    try {
      const { jobs, skipped } = await this.client.fetchBoard(board.slug);
      for (const reason of skipped) {
        this.logger.warn(`${board.company}: skipped ${reason}`);
      }
      const postings = mapAshbyJobs(board, jobs);
      const { created, updated } = await this.postings.upsertMany(postings);
      return {
        source: ASHBY_SOURCE,
        board: board.company,
        jobs: postings.length,
        created,
        updated,
        skipped: skipped.length,
      };
    } catch (error) {
      // One broken board shouldn't stop the rest. It shows up in the results.
      const result = failedResult(ASHBY_SOURCE, board.company, error);
      this.logger.error(`${board.company}: ${result.error}`);
      return result;
    }
  }
}
