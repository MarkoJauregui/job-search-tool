import { Injectable, Logger } from '@nestjs/common';
import { PostingsService } from '../../postings/postings.service.js';
import { failedResult, type IngestResult } from '../ingest-result.js';
import { HIMALAYAS_QUERIES } from './himalayas-search.js';
import { HimalayasClient } from './himalayas.client.js';
import { HIMALAYAS_SOURCE, mapHimalayasJobs } from './himalayas.mapper.js';
import type { HimalayasJob } from './himalayas.schema.js';

@Injectable()
export class HimalayasIngestService {
  private readonly logger = new Logger(HimalayasIngestService.name);

  constructor(
    private readonly client: HimalayasClient,
    private readonly postings: PostingsService,
  ) {}

  // The queries overlap, so their jobs are merged and saved as one batch,
  // reported in one "search" row. A failed query gets its own row.
  async ingestAll(
    queries: readonly string[] = HIMALAYAS_QUERIES,
    now: Date = new Date(),
  ): Promise<IngestResult[]> {
    const results: IngestResult[] = [];
    const byGuid = new Map<string, HimalayasJob>();
    let skipped = 0;

    // One at a time: the client spaces out every request.
    for (const query of queries) {
      try {
        const fetched = await this.client.search(query);
        for (const reason of fetched.skipped) {
          this.logger.warn(`${query}: skipped ${reason}`);
        }
        skipped += fetched.skipped.length;
        for (const job of fetched.jobs) {
          if (!byGuid.has(job.guid)) byGuid.set(job.guid, job);
        }
      } catch (error) {
        // One broken query shouldn't stop the rest. It shows up in the results.
        const result = failedResult(HIMALAYAS_SOURCE, query, error);
        this.logger.error(`${query}: ${result.error}`);
        results.push(result);
      }
    }

    // Drops the expired jobs.
    const postings = mapHimalayasJobs([...byGuid.values()], now);
    const { created, updated } = await this.postings.upsertMany(postings);
    // Their terms: remove jobs once they expire. After the save, so a job
    // whose expiry date moved later is kept.
    const removed = await this.postings.deleteExpired(HIMALAYAS_SOURCE, now);
    results.push({
      source: HIMALAYAS_SOURCE,
      board: 'search',
      jobs: postings.length,
      created,
      updated,
      skipped,
      removed,
    });
    return results;
  }
}
