import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { ASHBY_BOARDS } from '../src/ingest/ashby/ashby-boards.js';
import { AshbyIngestService } from '../src/ingest/ashby/ashby-ingest.service.js';
import { AshbyClient } from '../src/ingest/ashby/ashby.client.js';
import { GETONBOARD_CATEGORIES } from '../src/ingest/getonboard/getonboard-categories.js';
import { GetOnBoardClient } from '../src/ingest/getonboard/getonboard.client.js';
import { HIMALAYAS_QUERIES } from '../src/ingest/himalayas/himalayas-search.js';
import { HimalayasClient } from '../src/ingest/himalayas/himalayas.client.js';
import { IngestService } from '../src/ingest/ingest.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  ashbyJob,
  FakeAshbyClient,
  FakeGetOnBoardClient,
  FakeHimalayasClient,
  getOnBoardJob,
  himalayasJob,
} from './ingest-fakes.js';
import { clearPostings } from './test-db.js';

// `pnpm ingest` uses the real lists of boards and categories, so the fakes
// answer for whatever is in them.
function everyAshbyBoard<T>(answer: (slug: string) => T): Record<string, T> {
  return Object.fromEntries(
    ASHBY_BOARDS.map((board) => [board.slug, answer(board.slug)]),
  );
}

function everyCategory<T>(answer: (category: string) => T): Record<string, T> {
  return Object.fromEntries(
    GETONBOARD_CATEGORIES.map((category) => [category, answer(category)]),
  );
}

// Every query returns the same job, which is saved once.
function everyQuery<T>(answer: (query: string) => T): Record<string, T> {
  return Object.fromEntries(
    HIMALAYAS_QUERIES.map((query) => [query, answer(query)]),
  );
}

describe('IngestService', () => {
  const fakeAshby = new FakeAshbyClient();
  const fakeGetOnBoard = new FakeGetOnBoardClient();
  const fakeHimalayas = new FakeHimalayasClient();
  let moduleRef: TestingModule;
  let ingest: IngestService;
  let prisma: PrismaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AshbyClient)
      .useValue(fakeAshby)
      .overrideProvider(GetOnBoardClient)
      .useValue(fakeGetOnBoard)
      .overrideProvider(HimalayasClient)
      .useValue(fakeHimalayas)
      .compile();
    // The failing-source tests log errors on purpose. Keep the output clean.
    moduleRef.useLogger(false);
    await moduleRef.init();
    ingest = moduleRef.get(IngestService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  beforeEach(async () => {
    await clearPostings(prisma);
    fakeAshby.boards = everyAshbyBoard((slug) => [ashbyJob(`${slug}-1`)]);
    fakeGetOnBoard.categories = everyCategory((category) => [
      getOnBoardJob(`${category}-1`),
      getOnBoardJob(`${category}-2`),
    ]);
    fakeHimalayas.queries = everyQuery(() => [himalayasJob('shared')]);
  });

  function countFrom(source: string): Promise<number> {
    return prisma.jobPosting.count({ where: { source } });
  }

  it('runs every source and returns all their rows, Ashby first', async () => {
    const results = await ingest.ingestAll();

    expect(results.map(({ source, board }) => `${source}/${board}`)).toEqual([
      ...ASHBY_BOARDS.map((board) => `ashby/${board.company}`),
      ...GETONBOARD_CATEGORIES.map((category) => `getonboard/${category}`),
      'himalayas/search',
    ]);
    expect(results.every((result) => result.error === undefined)).toBe(true);
    expect(await countFrom('ashby')).toBe(ASHBY_BOARDS.length);
    expect(await countFrom('getonboard')).toBe(
      GETONBOARD_CATEGORIES.length * 2,
    );
    expect(await countFrom('himalayas')).toBe(1);
  });

  it('still runs Get on Board when every Ashby board fails', async () => {
    fakeAshby.boards = everyAshbyBoard(() => new Error('HTTP 500'));

    const results = await ingest.ingestAll();

    const ashby = results.filter((result) => result.source === 'ashby');
    expect(ashby).toHaveLength(ASHBY_BOARDS.length);
    expect(ashby.every((result) => result.error === 'HTTP 500')).toBe(true);
    expect(await countFrom('ashby')).toBe(0);
    expect(await countFrom('getonboard')).toBe(
      GETONBOARD_CATEGORIES.length * 2,
    );
  });

  it('still saves the Ashby postings when Get on Board fails', async () => {
    fakeGetOnBoard.categories = everyCategory(() => new Error('HTTP 503'));

    const results = await ingest.ingestAll();

    const getOnBoard = results.filter(
      (result) => result.source === 'getonboard',
    );
    expect(getOnBoard.every((result) => result.error === 'HTTP 503')).toBe(
      true,
    );
    expect(await countFrom('ashby')).toBe(ASHBY_BOARDS.length);
    expect(await countFrom('getonboard')).toBe(0);
  });
});

// Each source already turns a failed board into a row with an error. This is
// the case where a source throws anyway.
describe('IngestService, when a source throws', () => {
  const fakeGetOnBoard = new FakeGetOnBoardClient();
  const fakeHimalayas = new FakeHimalayasClient();
  let moduleRef: TestingModule;
  let ingest: IngestService;
  let prisma: PrismaService;

  beforeAll(async () => {
    const brokenAshby: Pick<AshbyIngestService, 'ingestAll'> = {
      ingestAll: () => Promise.reject(new Error('Ashby ingest blew up')),
    };
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AshbyIngestService)
      .useValue(brokenAshby)
      .overrideProvider(GetOnBoardClient)
      .useValue(fakeGetOnBoard)
      .overrideProvider(HimalayasClient)
      .useValue(fakeHimalayas)
      .compile();
    moduleRef.useLogger(false);
    await moduleRef.init();
    ingest = moduleRef.get(IngestService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  beforeEach(async () => {
    await clearPostings(prisma);
  });

  it('reports that source as failed and runs the next one', async () => {
    fakeGetOnBoard.categories = everyCategory((category) => [
      getOnBoardJob(`${category}-1`),
    ]);
    fakeHimalayas.queries = everyQuery(() => [himalayasJob('shared')]);

    const results = await ingest.ingestAll();

    expect(results[0]).toEqual({
      source: 'ashby',
      board: '(all)',
      jobs: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      error: 'Ashby ingest blew up',
    });
    expect(results.slice(1).map((result) => result.source)).toEqual([
      ...GETONBOARD_CATEGORIES.map(() => 'getonboard'),
      'himalayas',
    ]);
    expect(await prisma.jobPosting.count()).toBe(
      GETONBOARD_CATEGORIES.length + 1,
    );
  });
});
