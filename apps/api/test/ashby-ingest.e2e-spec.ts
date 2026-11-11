import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { AshbyIngestService } from '../src/ingest/ashby/ashby-ingest.service.js';
import { AshbyClient } from '../src/ingest/ashby/ashby.client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ashbyJob as job, FakeAshbyClient } from './ingest-fakes.js';
import { clearPostings } from './test-db.js';

describe('AshbyIngestService', () => {
  const fakeClient = new FakeAshbyClient();
  let moduleRef: TestingModule;
  let ingest: AshbyIngestService;
  let prisma: PrismaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AshbyClient)
      .useValue(fakeClient)
      .compile();
    // The failing-board test logs an error on purpose. Keep the output clean.
    moduleRef.useLogger(false);
    await moduleRef.init();
    ingest = moduleRef.get(AshbyIngestService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  beforeEach(async () => {
    await clearPostings(prisma);
  });

  it('saves postings from every board and reports counts per board', async () => {
    fakeClient.boards = { acme: [job('a'), job('b')], globex: [job('c')] };

    const results = await ingest.ingestAll([
      { company: 'Acme', slug: 'acme' },
      { company: 'Globex', slug: 'globex' },
    ]);

    expect(results).toEqual([
      {
        source: 'ashby',
        board: 'Acme',
        jobs: 2,
        created: 2,
        updated: 0,
        skipped: 0,
      },
      {
        source: 'ashby',
        board: 'Globex',
        jobs: 1,
        created: 1,
        updated: 0,
        skipped: 0,
      },
    ]);
    expect(await prisma.jobPosting.count({ where: { company: 'Acme' } })).toBe(
      2,
    );
    expect(
      await prisma.jobPosting.count({ where: { company: 'Globex' } }),
    ).toBe(1);
  });

  it('keeps going when one board fails, and reports the error', async () => {
    fakeClient.boards = {
      broken: new Error('Ashby board "broken" returned HTTP 404'),
      acme: [job('a')],
    };

    const results = await ingest.ingestAll([
      { company: 'Broken', slug: 'broken' },
      { company: 'Acme', slug: 'acme' },
    ]);

    expect(results).toEqual([
      {
        source: 'ashby',
        board: 'Broken',
        jobs: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        error: 'Ashby board "broken" returned HTTP 404',
      },
      {
        source: 'ashby',
        board: 'Acme',
        jobs: 1,
        created: 1,
        updated: 0,
        skipped: 0,
      },
    ]);
    expect(await prisma.jobPosting.count()).toBe(1);
  });

  it('saves the valid jobs and counts the skipped ones', async () => {
    fakeClient.boards = {
      acme: {
        jobs: [job('a')],
        skipped: ['job #1: title: Invalid input: expected string'],
      },
    };

    const results = await ingest.ingestAll([{ company: 'Acme', slug: 'acme' }]);

    expect(results).toEqual([
      {
        source: 'ashby',
        board: 'Acme',
        jobs: 1,
        created: 1,
        updated: 0,
        skipped: 1,
      },
    ]);
    expect(await prisma.jobPosting.count()).toBe(1);
  });
});
