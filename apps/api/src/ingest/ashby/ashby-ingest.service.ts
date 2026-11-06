import { Injectable, Logger } from '@nestjs/common';
import { PostingsService } from '../../postings/postings.service.js';
import { ASHBY_BOARDS, type AshbyBoard } from './ashby-boards.js';
import { AshbyClient } from './ashby.client.js';
import { mapAshbyJobs } from './ashby.mapper.js';

export interface BoardResult {
  company: string;
  jobs: number;
  created: number;
  updated: number;
  // Jobs Ashby sent that failed validation and weren't saved. Each one is
  // logged as a warning with the reason.
  skipped: number;
  error?: string;
}

@Injectable()
export class AshbyIngestService {
  private readonly logger = new Logger(AshbyIngestService.name);

  constructor(
    private readonly client: AshbyClient,
    private readonly postings: PostingsService,
  ) {}

  async ingestAll(
    boards: readonly AshbyBoard[] = ASHBY_BOARDS,
  ): Promise<BoardResult[]> {
    const results: BoardResult[] = [];
    // One board at a time. It's a handful of requests, so no need to hit
    // Ashby in parallel.
    for (const board of boards) {
      results.push(await this.ingestBoard(board));
    }
    return results;
  }

  private async ingestBoard(board: AshbyBoard): Promise<BoardResult> {
    try {
      const { jobs, skipped } = await this.client.fetchBoard(board.slug);
      for (const reason of skipped) {
        this.logger.warn(`${board.company}: skipped ${reason}`);
      }
      const postings = mapAshbyJobs(board, jobs);
      const { created, updated } = await this.postings.upsertMany(postings);
      return {
        company: board.company,
        jobs: postings.length,
        created,
        updated,
        skipped: skipped.length,
      };
    } catch (error) {
      // One broken board shouldn't stop the rest. It shows up in the results.
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`${board.company}: ${message}`);
      return {
        company: board.company,
        jobs: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        error: message,
      };
    }
  }
}
