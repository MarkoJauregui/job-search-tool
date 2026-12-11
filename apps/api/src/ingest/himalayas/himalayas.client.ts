import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { issueLines } from '../../common/zod-issues.js';
import { HIMALAYAS_COUNTRY, HIMALAYAS_SENIORITY } from './himalayas-search.js';
import {
  type HimalayasJob,
  type ParsedSearchPage,
  parseSearchPage,
} from './himalayas.schema.js';

// Public, no API key. Docs: himalayas.app/api
const SEARCH_URL = 'https://himalayas.app/jobs/api/search';
// Without a key the limits are lower and not published. One request at a
// time with this gap stays well under the keyed limit of 60 a minute.
const PAUSE_MS = 1500;
// 20 jobs a page. "developer" was about 18 pages on Nov 16. Far past that,
// something is off, and it's better to stop than to keep requesting.
const MAX_PAGES = 30;

export interface FetchedHimalayasJobs {
  jobs: HimalayasJob[];
  // One line per job that failed validation and was left out.
  skipped: string[];
}

@Injectable()
export class HimalayasClient {
  // The least time between any two requests, across queries too. Tests set
  // it to 0.
  pauseMs = PAUSE_MS;
  private lastRequestAt: number | null = null;

  async search(query: string): Promise<FetchedHimalayasJobs> {
    const jobs: HimalayasJob[] = [];
    const skipped: string[] = [];
    let received = 0;

    for (let page = 1; ; page++) {
      if (page > MAX_PAGES) {
        throw new Error(
          `Himalayas search "${query}" has more than ${MAX_PAGES} pages`,
        );
      }
      const parsed = await this.fetchPage(query, page);
      // The docs: pages can be short before the end, and totalCount is an
      // estimate. Only an empty page means there are no more.
      if (parsed.received === 0) break;
      jobs.push(...parsed.jobs);
      // "job #3" repeats on every page, so say which page.
      skipped.push(...parsed.skipped.map((line) => `page ${page}, ${line}`));
      received += parsed.received;
    }

    // If every job fails, it's not a few odd jobs. Himalayas probably changed
    // a field we rely on, so fail instead of reporting 0.
    if (received > 0 && jobs.length === 0) {
      throw new Error(`Every job failed validation, e.g. ${skipped[0]}`);
    }
    return { jobs, skipped };
  }

  private async fetchPage(
    query: string,
    page: number,
  ): Promise<ParsedSearchPage> {
    const url = new URL(SEARCH_URL);
    url.searchParams.set('q', query);
    url.searchParams.set('country', HIMALAYAS_COUNTRY);
    url.searchParams.set('seniority', HIMALAYAS_SENIORITY.join(','));
    url.searchParams.set('page', String(page));
    const where = `Himalayas search "${query}" page ${page}`;

    await this.waitForTurn();
    const response = await fetch(url, {
      headers: { 'User-Agent': 'job-search-tool (personal job search)' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      throw new Error(`${where} returned HTTP ${response.status}`);
    }

    let body: unknown;
    try {
      body = JSON.parse(await response.text());
    } catch {
      // Like a Cloudflare challenge page sent with a 200.
      throw new Error(`${where} did not return JSON`);
    }
    try {
      return parseSearchPage(body);
    } catch (error) {
      if (!(error instanceof z.ZodError)) throw error;
      throw new Error(
        `${where} is not a page of jobs: ${issueLines(error).join('; ')}`,
      );
    }
  }

  private async waitForTurn(): Promise<void> {
    if (this.lastRequestAt !== null) {
      const wait = this.lastRequestAt + this.pauseMs - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    }
    this.lastRequestAt = Date.now();
  }
}
