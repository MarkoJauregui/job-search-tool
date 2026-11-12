import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { PipelineSeedService } from '../src/pipeline/pipeline-seed.service.js';
import { PipelineService } from '../src/pipeline/pipeline.service.js';
import type { SeedFile } from '../src/pipeline/seed-file.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearPostings } from './test-db.js';

describe('PipelineSeedService', () => {
  let moduleRef: TestingModule;
  let seeder: PipelineSeedService;
  let pipeline: PipelineService;
  let prisma: PrismaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();
    seeder = moduleRef.get(PipelineSeedService);
    pipeline = moduleRef.get(PipelineService);
    prisma = moduleRef.get(PrismaService);
  });

  beforeEach(async () => {
    await clearPostings(prisma);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  // A posting an ingest would have saved.
  function addIngestedPosting() {
    return prisma.jobPosting.create({
      data: {
        source: 'ashby',
        externalId: 'abc-123',
        company: 'Acme',
        title: 'Software Engineer',
        url: 'https://jobs.ashbyhq.com/acme/abc-123',
        description: 'Build things with TypeScript.',
      },
    });
  }

  const ingested = {
    source: 'ashby',
    externalId: 'abc-123',
    appliedOn: '2026-11-11',
  };
  const byHand = {
    company: 'Globex',
    title: 'Full Stack Developer',
    url: 'https://jobs.example.com/globex/full-stack',
    location: 'Remote, Argentina',
    locations: ['Argentina'],
    workplaceType: 'Remote' as const,
    appliedOn: '2026-11-04',
  };
  const file = (overrides: Partial<SeedFile> = {}): SeedFile => ({
    existing: [],
    manual: [],
    ...overrides,
  });

  it('marks a posting from the database as applied on the given day', async () => {
    const posting = await addIngestedPosting();

    const results = await seeder.seed(
      file({ existing: [{ ...ingested, notes: 'Applied through Ashby' }] }),
    );

    expect(results).toEqual([
      {
        company: 'Acme',
        title: 'Software Engineer',
        posting: 'existing',
        entry: 'created',
        status: 'applied',
      },
    ]);
    const [entry] = await pipeline.list();
    expect(entry).toMatchObject({
      status: 'applied',
      notes: 'Applied through Ashby',
      history: [{ status: 'applied', changedOn: '2026-11-11' }],
      posting: { id: posting.id },
    });
  });

  it('adds a posting by hand, keyed on its link, and marks it applied', async () => {
    const results = await seeder.seed(file({ manual: [byHand] }));

    expect(results).toEqual([
      {
        company: 'Globex',
        title: 'Full Stack Developer',
        posting: 'created',
        entry: 'created',
        status: 'applied',
      },
    ]);
    const posting = await prisma.jobPosting.findFirstOrThrow();
    expect(posting).toMatchObject({
      source: 'manual',
      externalId: byHand.url,
      company: 'Globex',
      title: 'Full Stack Developer',
      url: byHand.url,
      location: 'Remote, Argentina',
      locations: ['Argentina'],
      workplaceType: 'Remote',
      seniority: null,
      description: null,
      postedAt: null,
    });
    const [entry] = await pipeline.list();
    expect(entry?.history).toEqual([
      { status: 'applied', changedOn: '2026-11-04' },
    ]);
  });

  it('changes nothing when it runs a second time', async () => {
    await addIngestedPosting();
    const seedFile = file({ existing: [ingested], manual: [byHand] });
    await seeder.seed(seedFile);

    const results = await seeder.seed(seedFile);

    expect(results.map(({ posting, entry }) => ({ posting, entry }))).toEqual([
      { posting: 'existing', entry: 'kept' },
      { posting: 'existing', entry: 'kept' },
    ]);
    expect(await prisma.jobPosting.count()).toBe(2);
    expect(await prisma.pipelineEntry.count()).toBe(2);
    expect(await prisma.pipelineStatusChange.count()).toBe(2);
  });

  it('leaves alone an entry that has moved on since the first run', async () => {
    const posting = await addIngestedPosting();
    await seeder.seed(file({ existing: [ingested] }));
    await pipeline.update(posting.id, {
      status: 'interview',
      notes: 'Call on Friday',
    });

    const results = await seeder.seed(
      file({ existing: [{ ...ingested, notes: 'From the seed file' }] }),
    );

    expect(results[0]).toMatchObject({ entry: 'kept', status: 'interview' });
    const [entry] = await pipeline.list();
    expect(entry).toMatchObject({
      status: 'interview',
      notes: 'Call on Friday',
    });
    expect(entry?.history).toHaveLength(2);
  });

  it('leaves alone a hand-added posting that was edited since the first run', async () => {
    await seeder.seed(file({ manual: [byHand] }));
    await prisma.jobPosting.updateMany({
      data: { description: 'Pasted in later.' },
    });

    await seeder.seed(
      file({ manual: [{ ...byHand, title: 'Changed title' }] }),
    );

    const posting = await prisma.jobPosting.findFirstOrThrow();
    expect(posting).toMatchObject({
      title: 'Full Stack Developer',
      description: 'Pasted in later.',
    });
  });

  it('reports a posting it cannot find and still seeds the rest', async () => {
    const results = await seeder.seed(
      file({ existing: [ingested], manual: [byHand] }),
    );

    expect(results).toEqual([
      {
        company: '?',
        title: 'ashby / abc-123',
        posting: 'missing',
        entry: 'none',
        status: null,
        error: 'Not in the database. Run `pnpm ingest` first.',
      },
      {
        company: 'Globex',
        title: 'Full Stack Developer',
        posting: 'created',
        entry: 'created',
        status: 'applied',
      },
    ]);
    expect(await prisma.pipelineEntry.count()).toBe(1);
  });
});
