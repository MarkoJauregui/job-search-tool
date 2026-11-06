import { Injectable } from '@nestjs/common';
import { parseJobBoard, type ParsedJobBoard } from './ashby.schema.js';

// Public, no API key. Docs: developers.ashbyhq.com/docs/public-job-posting-api
const ASHBY_API = 'https://api.ashbyhq.com/posting-api/job-board';

@Injectable()
export class AshbyClient {
  async fetchBoard(slug: string): Promise<ParsedJobBoard> {
    const response = await fetch(`${ASHBY_API}/${encodeURIComponent(slug)}`, {
      headers: { 'User-Agent': 'job-search-tool (personal job search)' },
      // Don't hang the whole run on one slow board.
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      throw new Error(`Ashby board "${slug}" returned HTTP ${response.status}`);
    }
    const body: unknown = await response.json();
    return parseJobBoard(body);
  }
}
