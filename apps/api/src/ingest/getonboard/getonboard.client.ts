import { Injectable } from '@nestjs/common';
import { type GetOnBoardJob, parseJobsPage } from './getonboard.schema.js';

// Public, no API key. Docs: www.getonbrd.com/api-doc.html
const GETONBOARD_API = 'https://www.getonbrd.com/api/v0';
// The most the API allows per page.
const PER_PAGE = 120;
// The programming category is 3 pages. Far past that, something is off, and
// it's better to stop than to keep requesting.
const MAX_PAGES = 25;
// Without these the API sends only an id for each related record, with no
// company name or country names.
const EXPAND = [
  'company',
  'seniority',
  'location_cities',
  'location_tenants',
  'location_regions',
];

export interface FetchedJobs {
  jobs: GetOnBoardJob[];
  // One line per job that failed validation and was left out.
  skipped: string[];
}

@Injectable()
export class GetOnBoardClient {
  // Every published job in a category, e.g. "programming".
  async fetchCategory(category: string): Promise<FetchedJobs> {
    const jobs: GetOnBoardJob[] = [];
    const skipped: string[] = [];
    let received = 0;

    // One page at a time. It's a few requests, so no need to hit the API in
    // parallel.
    for (let page = 1; ; page++) {
      if (page > MAX_PAGES) {
        throw new Error(
          `Get on Board category "${category}" has more than ${MAX_PAGES} pages`,
        );
      }
      const parsed = parseJobsPage(await this.fetchPage(category, page));
      jobs.push(...parsed.jobs);
      // "job #3" repeats on every page, so say which page.
      skipped.push(...parsed.skipped.map((line) => `page ${page}, ${line}`));
      received += parsed.received;
      // An empty page also ends it, in case total_pages is wrong.
      if (page >= parsed.totalPages || parsed.received === 0) break;
    }

    // If every job fails, it's not a few odd jobs. Get on Board probably
    // changed a field we rely on, so fail instead of reporting 0.
    if (received > 0 && jobs.length === 0) {
      throw new Error(`Every job failed validation, e.g. ${skipped[0]}`);
    }
    return { jobs, skipped };
  }

  private async fetchPage(category: string, page: number): Promise<unknown> {
    const url = new URL(
      `${GETONBOARD_API}/categories/${encodeURIComponent(category)}/jobs`,
    );
    url.searchParams.set('page', String(page));
    url.searchParams.set('per_page', String(PER_PAGE));
    // English country names, whatever the default language is. The mapper
    // looks for "Argentina".
    url.searchParams.set('lang', 'en');
    for (const relation of EXPAND)
      url.searchParams.append('expand[]', relation);

    const response = await fetch(url, {
      headers: { 'User-Agent': 'job-search-tool (personal job search)' },
      // A page is close to 1 MB. Don't hang the whole run on a slow one.
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      throw new Error(
        `Get on Board category "${category}" returned HTTP ${response.status}`,
      );
    }
    const body: unknown = await response.json();
    return body;
  }
}
