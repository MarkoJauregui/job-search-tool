import type { AshbyClient } from '../src/ingest/ashby/ashby.client.js';
import type {
  AshbyJob,
  ParsedJobBoard,
} from '../src/ingest/ashby/ashby.schema.js';
import type {
  FetchedJobs,
  GetOnBoardClient,
} from '../src/ingest/getonboard/getonboard.client.js';
import type { GetOnBoardJob } from '../src/ingest/getonboard/getonboard.schema.js';
import type {
  FetchedHimalayasJobs,
  HimalayasClient,
} from '../src/ingest/himalayas/himalayas.client.js';
import type { HimalayasJob } from '../src/ingest/himalayas/himalayas.schema.js';

// Stand in for the network only; mapping and saving stay real. `implements`
// makes tsc flag a fake if the real client changes, since useValue() won't.

export function ashbyJob(id: string): AshbyJob {
  return {
    id,
    title: `Engineer ${id}`,
    location: 'Remote',
    jobUrl: `https://jobs.ashbyhq.com/acme/${id}`,
    descriptionPlain: 'Build things.',
    publishedAt: '2026-07-31T18:56:39.246+00:00',
    isListed: true,
  };
}

export class FakeAshbyClient implements Pick<AshbyClient, 'fetchBoard'> {
  boards: Record<string, AshbyJob[] | ParsedJobBoard | Error> = {};

  fetchBoard(slug: string): Promise<ParsedJobBoard> {
    const result = this.boards[slug];
    if (result === undefined) {
      return Promise.reject(new Error(`Test didn't set up board "${slug}"`));
    }
    if (result instanceof Error) return Promise.reject(result);
    // A plain list of jobs is shorthand for a board with nothing skipped.
    return Promise.resolve(
      Array.isArray(result) ? { jobs: result, skipped: [] } : result,
    );
  }
}

// A fully remote job, so the mapper keeps it.
export function getOnBoardJob(id: string): GetOnBoardJob {
  return {
    id,
    attributes: {
      title: `Engineer ${id}`,
      description: '<p>Build things.</p>',
      remote: true,
      remote_modality: 'fully_remote',
      countries: ['Remote'],
      published_at: 1794401229,
      company: { data: { attributes: { name: 'Acme' } } },
      seniority: {
        data: { attributes: { name: 'Junior', locale_key: 'junior' } },
      },
    },
    links: { public_url: `https://www.getonbrd.com/jobs/${id}` },
  };
}

export class FakeGetOnBoardClient implements Pick<
  GetOnBoardClient,
  'fetchCategory'
> {
  categories: Record<string, GetOnBoardJob[] | FetchedJobs | Error> = {};

  fetchCategory(category: string): Promise<FetchedJobs> {
    const result = this.categories[category];
    if (result === undefined) {
      return Promise.reject(
        new Error(`Test didn't set up category "${category}"`),
      );
    }
    if (result instanceof Error) return Promise.reject(result);
    // A plain list of jobs is shorthand for a fetch with nothing skipped.
    return Promise.resolve(
      Array.isArray(result) ? { jobs: result, skipped: [] } : result,
    );
  }
}

// Open to Argentina, with no expiry date, so the mapper keeps it.
export function himalayasJob(slug: string): HimalayasJob {
  return {
    guid: `https://himalayas.app/companies/acme/jobs/${slug}`,
    title: `Engineer ${slug}`,
    companyName: 'Acme',
    applicationLink: `https://himalayas.app/companies/acme/jobs/${slug}?utm_source=api`,
    description: '<p>Build things.</p>',
    locationRestrictions: ['Argentina'],
    seniority: ['Mid-level'],
  };
}

export class FakeHimalayasClient implements Pick<HimalayasClient, 'search'> {
  queries: Record<string, HimalayasJob[] | Error> = {};

  search(query: string): Promise<FetchedHimalayasJobs> {
    const result = this.queries[query];
    if (result === undefined) {
      return Promise.reject(new Error(`Test didn't set up query "${query}"`));
    }
    if (result instanceof Error) return Promise.reject(result);
    return Promise.resolve({ jobs: result, skipped: [] });
  }
}
