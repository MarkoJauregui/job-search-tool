import { readFileSync } from 'node:fs';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { HimalayasIngestService } from '../src/ingest/himalayas/himalayas-ingest.service.js';
import { HimalayasClient } from '../src/ingest/himalayas/himalayas.client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { passesPrefilter } from '../src/scoring/prefilter.js';
import { clearPostings } from './test-db.js';

// Page 1 of a real "backend" search from Dec 10, cut to 3 jobs with short
// descriptions: Hivex (open anywhere), Anyone AI (Argentina only) and
// Selection Book (four countries, entry and mid level).
const samplePage: unknown = JSON.parse(
  readFileSync(
    new URL('./fixtures/himalayas-search-page.json', import.meta.url),
    'utf8',
  ),
);

const HIVEX =
  'https://himalayas.app/companies/hivex/jobs/backend-developer-nestjs-8881375120';
const SELECTION_BOOK_EXPIRES = new Date(1797267640 * 1000);
const NOW = new Date('2026-12-10T12:00:00Z');

// Only the network is fake. The client, the checks, the mapper and the save
// all run for real. Page 1 of each query in `answers` gets that answer: the
// sample page, or an HTTP status. Every other page is empty.
function stubHimalayas(answers: Record<string, unknown>): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input);
      const answer = answers[url.searchParams.get('q') ?? ''];
      if (url.searchParams.get('page') !== '1' || answer === undefined) {
        return Promise.resolve(Response.json({ jobs: [] }));
      }
      if (typeof answer === 'number') {
        return Promise.resolve(
          Response.json({ error: 'Not found' }, { status: answer }),
        );
      }
      return Promise.resolve(Response.json(answer));
    }),
  );
}

describe('HimalayasIngestService', () => {
  let moduleRef: TestingModule;
  let ingest: HimalayasIngestService;
  let prisma: PrismaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    // The failing-query test logs an error on purpose. Keep the output clean.
    moduleRef.useLogger(false);
    await moduleRef.init();
    // No pause between requests here: the network is fake.
    moduleRef.get(HimalayasClient).pauseMs = 0;
    ingest = moduleRef.get(HimalayasIngestService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  beforeEach(async () => {
    await clearPostings(prisma);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves a recorded page of jobs and reports the counts', async () => {
    stubHimalayas({ backend: samplePage });

    const results = await ingest.ingestAll(['backend'], NOW);

    expect(results).toEqual([
      {
        source: 'himalayas',
        board: 'search',
        jobs: 3,
        created: 3,
        updated: 0,
        skipped: 0,
      },
    ]);
    const saved = await prisma.jobPosting.findMany({
      orderBy: { company: 'asc' },
    });
    expect(saved.map((posting) => posting.company)).toEqual([
      'Anyone AI',
      'Hivex',
      'Selection Book',
    ]);
    expect(saved[1]).toMatchObject({
      source: 'himalayas',
      externalId: HIVEX,
      title: 'Backend Developer (NestJS)',
      location: 'Remote',
      locations: ['Remote'],
      workplaceType: 'Remote',
      seniority: 'Mid-level',
      url: `${HIVEX}?utm_source=api`,
      postedAt: new Date(1795711767 * 1000),
    });
    expect(saved[0].description).toBe(
      [
        'Seniority: Mid-level',
        'Salary: 45-80 USD/hour',
        '',
        'Anyone AI is recruiting skilled Backend Developers in Argentina (Python and JavaScript/TypeScript).',
      ].join('\n'),
    );
    expect(saved[2]).toMatchObject({
      location: 'Remote (Argentina +3 more)',
      locations: ['Argentina', 'Bolivia', 'Chile', 'Colombia'],
      seniority: 'Entry-level, Mid-level',
    });
  });

  it('saves a job once when several queries return it', async () => {
    stubHimalayas({ backend: samplePage, developer: samplePage });

    const results = await ingest.ingestAll(['backend', 'developer'], NOW);

    expect(results).toEqual([
      expect.objectContaining({ jobs: 3, created: 3, updated: 0 }),
    ]);
    expect(await prisma.jobPosting.count()).toBe(3);
  });

  it('updates postings it already has instead of adding them again', async () => {
    stubHimalayas({ backend: samplePage });
    await ingest.ingestAll(['backend'], NOW);

    const results = await ingest.ingestAll(['backend'], NOW);

    expect(results[0]).toMatchObject({ jobs: 3, created: 0, updated: 3 });
    expect(await prisma.jobPosting.count()).toBe(3);
  });

  it('skips jobs that have expired', async () => {
    stubHimalayas({ backend: samplePage });
    const afterSelectionBookExpires = new Date(
      SELECTION_BOOK_EXPIRES.getTime() + 1000,
    );

    const results = await ingest.ingestAll(
      ['backend'],
      afterSelectionBookExpires,
    );

    expect(results[0]).toMatchObject({ jobs: 2, created: 2 });
    const companies = await prisma.jobPosting.findMany({
      select: { company: true },
      orderBy: { company: 'asc' },
    });
    expect(companies.map(({ company }) => company)).toEqual([
      'Anyone AI',
      'Hivex',
    ]);
  });

  it('keeps going when one query fails, and reports the error', async () => {
    stubHimalayas({ frontend: 404, backend: samplePage });

    const results = await ingest.ingestAll(['frontend', 'backend'], NOW);

    expect(results).toEqual([
      {
        source: 'himalayas',
        board: 'frontend',
        jobs: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        error: 'Himalayas search "frontend" page 1 returned HTTP 404',
      },
      {
        source: 'himalayas',
        board: 'search',
        jobs: 3,
        created: 3,
        updated: 0,
        skipped: 0,
      },
    ]);
    expect(await prisma.jobPosting.count()).toBe(3);
  });

  // The pre-filter doesn't change for Himalayas. It reads the saved rows, so
  // these have to come out in a shape it already understands.
  it('saves postings the existing pre-filter can read', async () => {
    stubHimalayas({ backend: samplePage });

    await ingest.ingestAll(['backend'], NOW);

    const saved = await prisma.jobPosting.findMany();
    expect(saved.map(passesPrefilter)).toEqual([true, true, true]);
  });
});
