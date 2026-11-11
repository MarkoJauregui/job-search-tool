import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PostingsModule } from '../src/postings/postings.module.js';
import {
  PostingsService,
  type PostingInput,
} from '../src/postings/postings.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearPostings } from './test-db.js';

function posting(overrides: Partial<PostingInput> = {}): PostingInput {
  return {
    source: 'ashby',
    externalId: 'job-1',
    company: 'Supabase',
    title: 'Full-Stack Engineer',
    location: 'Remote',
    locations: ['Remote'],
    workplaceType: 'Remote',
    seniority: null,
    url: 'https://jobs.ashbyhq.com/supabase/job-1',
    description: 'Build things with Postgres.',
    postedAt: new Date('2026-07-31T18:56:39.246Z'),
    ...overrides,
  };
}

// Dedupe is the database's unique index plus upsert, so this runs against
// the real test Postgres, not a mock.
describe('PostingsService.upsertMany', () => {
  let moduleRef: TestingModule;
  let postings: PostingsService;
  let prisma: PrismaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), PostingsModule],
    }).compile();
    await moduleRef.init();
    postings = moduleRef.get(PostingsService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  beforeEach(async () => {
    await clearPostings(prisma);
  });

  it('creates new postings and counts them as created', async () => {
    const result = await postings.upsertMany([
      posting({ externalId: 'a' }),
      posting({ externalId: 'b' }),
    ]);

    expect(result).toEqual({ created: 2, updated: 0 });
    expect(await prisma.jobPosting.count()).toBe(2);
  });

  it('does not duplicate a posting that comes in twice', async () => {
    await postings.upsertMany([posting()]);
    const secondRun = await postings.upsertMany([posting()]);

    expect(secondRun).toEqual({ created: 0, updated: 1 });
    expect(await prisma.jobPosting.count()).toBe(1);
  });

  // The upsert's `update` lists its columns by hand, so this checks each new
  // column actually gets updated on a rerun.
  it('updates changed fields but keeps the id and createdAt', async () => {
    await postings.upsertMany([posting({ title: 'Engineer' })]);
    const before = await prisma.jobPosting.findFirstOrThrow();

    await postings.upsertMany([
      posting({
        title: 'Senior Engineer',
        location: null,
        locations: ['Chile', 'Argentina'],
        workplaceType: 'Hybrid',
        seniority: 'senior',
      }),
    ]);
    const after = await prisma.jobPosting.findFirstOrThrow();

    expect(after.title).toBe('Senior Engineer');
    expect(after.location).toBeNull();
    expect(after.locations).toEqual(['Chile', 'Argentina']);
    expect(after.workplaceType).toBe('Hybrid');
    expect(after.seniority).toBe('senior');
    expect(after.id).toBe(before.id);
    expect(after.createdAt).toEqual(before.createdAt);
  });

  it('keeps the same job id from two sources as separate postings', async () => {
    await postings.upsertMany([
      posting({ source: 'ashby' }),
      posting({ source: 'linkedin' }),
    ]);

    expect(await prisma.jobPosting.count()).toBe(2);
  });

  it('collapses a posting repeated within one batch, keeping the last copy', async () => {
    const result = await postings.upsertMany([
      posting({ title: 'First copy' }),
      posting({ title: 'Last copy' }),
    ]);

    expect(result).toEqual({ created: 1, updated: 0 });
    const rows = await prisma.jobPosting.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('Last copy');
  });
});
