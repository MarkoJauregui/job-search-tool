import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearPostings } from './test-db.js';

describe('GET /postings/scored/:id (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearPostings(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  function addPosting(title = 'Full Stack Engineer') {
    return prisma.jobPosting.create({
      data: {
        source: 'getonboard',
        externalId: title,
        company: 'Acme',
        title,
        location: 'Remote (Argentina)',
        locations: ['Argentina'],
        workplaceType: 'Remote',
        seniority: 'semi_senior',
        url: `https://www.getonbrd.com/jobs/${encodeURIComponent(title)}`,
        description: 'Build things with TypeScript.\n\nRemote from Argentina.',
      },
    });
  }

  function addScore(
    postingId: number,
    promptVersion: string,
    score: number,
    notes: { reasons?: string[]; gaps?: string[] } = {},
  ) {
    return prisma.jobScore.create({
      data: {
        jobPostingId: postingId,
        promptVersion,
        model: 'claude-opus-5-5',
        score,
        seniorityFit: 'stretch',
        reasons: notes.reasons ?? [],
        gaps: notes.gaps ?? [],
        frameworks: [],
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
      },
    });
  }

  const getScored = (id: number | string) =>
    request(app.getHttpServer()).get(`/postings/scored/${id}`);

  it('returns the posting with its description, score, reasons and gaps', async () => {
    const posting = await addPosting();
    await addScore(posting.id, 'v1', 70, {
      reasons: ['TypeScript and Nest.js match', 'Remote in Argentina'],
      gaps: ['AWS'],
    });

    const response = await getScored(posting.id).expect(200);

    expect(response.body).toEqual({
      posting: {
        id: posting.id,
        source: 'getonboard',
        company: 'Acme',
        title: 'Full Stack Engineer',
        location: 'Remote (Argentina)',
        workplaceType: 'Remote',
        seniority: 'semi_senior',
        url: posting.url,
        postedAt: null,
        description: 'Build things with TypeScript.\n\nRemote from Argentina.',
      },
      latestScore: {
        score: 70,
        seniorityFit: 'stretch',
        promptVersion: 'v1',
        reasons: ['TypeScript and Nest.js match', 'Remote in Argentina'],
        gaps: ['AWS'],
      },
      status: 'found',
    });
  });

  it('returns the newest score when the posting has several', async () => {
    const posting = await addPosting();
    await addScore(posting.id, 'v1', 90, { reasons: ['Old reason'] });
    await addScore(posting.id, 'v2', 40, { reasons: ['New reason'] });

    const response = await getScored(posting.id).expect(200);

    expect(response.body.latestScore).toMatchObject({
      score: 40,
      promptVersion: 'v2',
      reasons: ['New reason'],
    });
  });

  it('shows the pipeline status of a posting I have acted on', async () => {
    const posting = await addPosting();
    await addScore(posting.id, 'v1', 70);
    await request(app.getHttpServer())
      .patch(`/pipeline/${posting.id}`)
      .send({ status: 'applied' })
      .expect(200);

    const response = await getScored(posting.id).expect(200);

    expect(response.body.status).toBe('applied');
  });

  it('returns only the posting asked for', async () => {
    const other = await addPosting('Other');
    const wanted = await addPosting('Wanted');
    await addScore(other.id, 'v1', 80);
    await addScore(wanted.id, 'v1', 50);

    const response = await getScored(wanted.id).expect(200);

    expect(response.body.posting.title).toBe('Wanted');
    expect(response.body.latestScore.score).toBe(50);
  });

  it('answers 404 for an id no posting has', async () => {
    const response = await getScored(999).expect(404);

    expect(response.body.message).toBe('Posting 999 not found');
  });

  it('answers 404 for a posting that has no score yet', async () => {
    const posting = await addPosting('Not scored yet');

    const response = await getScored(posting.id).expect(404);

    expect(response.body.message).toBe(
      `Posting ${posting.id} has no score yet`,
    );
  });

  it.each(['abc', '0', '-1', '1.5', '99999999999'])(
    'answers 400 for the id "%s"',
    async (id) => {
      await getScored(id).expect(400);
    },
  );

  it('still answers the whole list on /postings/scored', async () => {
    const posting = await addPosting();
    await addScore(posting.id, 'v1', 70);

    const response = await request(app.getHttpServer())
      .get('/postings/scored')
      .expect(200);

    expect(response.body).toHaveLength(1);
  });
});
