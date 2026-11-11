import { Injectable, Logger } from '@nestjs/common';
import { PostingsService } from '../../postings/postings.service.js';
import { failedResult, type IngestResult } from '../ingest-result.js';
import { GETONBOARD_CATEGORIES } from './getonboard-categories.js';
import { GetOnBoardClient } from './getonboard.client.js';
import { GETONBOARD_SOURCE, mapGetOnBoardJobs } from './getonboard.mapper.js';

@Injectable()
export class GetOnBoardIngestService {
  private readonly logger = new Logger(GetOnBoardIngestService.name);

  constructor(
    private readonly client: GetOnBoardClient,
    private readonly postings: PostingsService,
  ) {}

  async ingestAll(
    categories: readonly string[] = GETONBOARD_CATEGORIES,
  ): Promise<IngestResult[]> {
    const results: IngestResult[] = [];
    for (const category of categories) {
      results.push(await this.ingestCategory(category));
    }
    return results;
  }

  private async ingestCategory(category: string): Promise<IngestResult> {
    try {
      const { jobs, skipped } = await this.client.fetchCategory(category);
      for (const reason of skipped) {
        this.logger.warn(`${category}: skipped ${reason}`);
      }
      // Drops the jobs that are neither remote nor in Argentina.
      const postings = mapGetOnBoardJobs(jobs);
      const { created, updated } = await this.postings.upsertMany(postings);
      return {
        source: GETONBOARD_SOURCE,
        board: category,
        jobs: postings.length,
        created,
        updated,
        skipped: skipped.length,
      };
    } catch (error) {
      // One broken category shouldn't stop the rest. It shows up in the results.
      const result = failedResult(GETONBOARD_SOURCE, category, error);
      this.logger.error(`${category}: ${result.error}`);
      return result;
    }
  }
}
