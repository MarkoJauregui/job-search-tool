import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { GetOnBoardIngestService } from '../src/ingest/getonboard/getonboard-ingest.service.js';
import { GetOnBoardClient } from '../src/ingest/getonboard/getonboard.client.js';
import type { GetOnBoardJob } from '../src/ingest/getonboard/getonboard.schema.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  FakeGetOnBoardClient,
  getOnBoardJob as remoteJob,
} from './ingest-fakes.js';
import { clearPostings } from './test-db.js';

function officeJobInChile(id: string): GetOnBoardJob {
  const job = remoteJob(id);
  return {
    ...job,
    attributes: {
      ...job.attributes,
      remote: false,
      remote_modality: 'hybrid',
      countries: ['Chile'],
    },
  };
}

describe('GetOnBoardIngestService', () => {
  const fakeClient = new FakeGetOnBoardClient();
  let moduleRef: TestingModule;
  let ingest: GetOnBoardIngestService;
  let prisma: PrismaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(GetOnBoardClient)
      .useValue(fakeClient)
      .compile();
    // The failing-category test logs an error on purpose. Keep the output clean.
    moduleRef.useLogger(false);
    await moduleRef.init();
    ingest = moduleRef.get(GetOnBoardIngestService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  beforeEach(async () => {
    await clearPostings(prisma);
  });

  it('saves the postings of a category and reports the counts', async () => {
    fakeClient.categories = { programming: [remoteJob('a'), remoteJob('b')] };

    const results = await ingest.ingestAll(['programming']);

    expect(results).toEqual([
      {
        source: 'getonboard',
        board: 'programming',
        jobs: 2,
        created: 2,
        updated: 0,
        skipped: 0,
      },
    ]);
    const saved = await prisma.jobPosting.findMany({
      orderBy: { externalId: 'asc' },
    });
    expect(saved.map((posting) => posting.externalId)).toEqual(['a', 'b']);
    expect(saved[0]).toMatchObject({
      source: 'getonboard',
      company: 'Acme',
      title: 'Engineer a',
      location: 'Remote',
      locations: ['Remote'],
      workplaceType: 'Remote',
      seniority: 'junior',
      url: 'https://www.getonbrd.com/jobs/a',
      description: 'Seniority: Junior\n\nBuild things.',
    });
  });

  it('updates postings it already has instead of adding them again', async () => {
    fakeClient.categories = { programming: [remoteJob('a')] };
    await ingest.ingestAll(['programming']);
    fakeClient.categories = { programming: [remoteJob('a'), remoteJob('b')] };

    const results = await ingest.ingestAll(['programming']);

    expect(results[0]).toMatchObject({ jobs: 2, created: 1, updated: 1 });
    expect(await prisma.jobPosting.count()).toBe(2);
  });

  it('saves nothing, without an error, when no job is remote or in Argentina', async () => {
    fakeClient.categories = { programming: [officeJobInChile('a')] };

    const results = await ingest.ingestAll(['programming']);

    expect(results).toEqual([
      {
        source: 'getonboard',
        board: 'programming',
        jobs: 0,
        created: 0,
        updated: 0,
        skipped: 0,
      },
    ]);
    expect(await prisma.jobPosting.count()).toBe(0);
  });

  it('keeps going when one category fails, and reports the error', async () => {
    fakeClient.categories = {
      broken: new Error('Get on Board category "broken" returned HTTP 404'),
      programming: [remoteJob('a')],
    };

    const results = await ingest.ingestAll(['broken', 'programming']);

    expect(results).toEqual([
      {
        source: 'getonboard',
        board: 'broken',
        jobs: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        error: 'Get on Board category "broken" returned HTTP 404',
      },
      {
        source: 'getonboard',
        board: 'programming',
        jobs: 1,
        created: 1,
        updated: 0,
        skipped: 0,
      },
    ]);
    expect(await prisma.jobPosting.count()).toBe(1);
  });

  it('saves the valid jobs and counts the skipped ones', async () => {
    fakeClient.categories = {
      programming: {
        jobs: [remoteJob('a')],
        skipped: ['page 1, job #1: id: Invalid input: expected string'],
      },
    };

    const results = await ingest.ingestAll(['programming']);

    expect(results[0]).toMatchObject({ jobs: 1, created: 1, skipped: 1 });
    expect(await prisma.jobPosting.count()).toBe(1);
  });
});
