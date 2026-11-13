import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearPostings } from './test-db.js';

describe('GET /postings/scored (e2e)', () => {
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

  function addPosting(title: string) {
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
        description: 'Build things with TypeScript.',
      },
    });
  }

  function addScore(postingId: number, promptVersion: string, score: number) {
    return prisma.jobScore.create({
      data: {
        jobPostingId: postingId,
        promptVersion,
        model: 'claude-opus-5-5',
        score,
        seniorityFit: 'stretch',
        reasons: [],
        gaps: [],
        frameworks: [],
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
      },
    });
  }

  const listScored = () => request(app.getHttpServer()).get('/postings/scored');
  const titles = (body: { posting: { title: string } }[]) =>
    body.map((row) => row.posting.title);

  it('leaves out postings that have no score', async () => {
    await addPosting('Not scored yet');

    const response = await listScored().expect(200);

    expect(response.body).toEqual([]);
  });

  it('lists a scored posting with its score, counted as found', async () => {
    const posting = await addPosting('Full Stack Engineer');
    await addScore(posting.id, 'v1', 70);

    const response = await listScored().expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({
      posting: {
        id: posting.id,
        source: 'getonboard',
        company: 'Acme',
        title: 'Full Stack Engineer',
        location: 'Remote (Argentina)',
        workplaceType: 'Remote',
        seniority: 'semi_senior',
        url: posting.url,
      },
      latestScore: { score: 70, seniorityFit: 'stretch', promptVersion: 'v1' },
      status: 'found',
    });
  });

  it("leaves the posting's description out of the answer", async () => {
    const posting = await addPosting('Full Stack Engineer');
    await addScore(posting.id, 'v1', 70);

    const response = await listScored();

    expect(response.body[0].posting).not.toHaveProperty('description');
  });

  it('puts the highest score first', async () => {
    const low = await addPosting('Low');
    const high = await addPosting('High');
    const middle = await addPosting('Middle');
    await addScore(low.id, 'v1', 30);
    await addScore(high.id, 'v1', 80);
    await addScore(middle.id, 'v1', 55);

    const response = await listScored();

    expect(titles(response.body)).toEqual(['High', 'Middle', 'Low']);
  });

  it('ranks a posting by its newest score when it has several', async () => {
    const rescored = await addPosting('Rescored lower');
    const steady = await addPosting('Steady');
    await addScore(rescored.id, 'v1', 90);
    await addScore(steady.id, 'v1', 60);
    await addScore(rescored.id, 'v2', 40);

    const response = await listScored();

    expect(titles(response.body)).toEqual(['Steady', 'Rescored lower']);
    expect(response.body[1].latestScore).toMatchObject({
      score: 40,
      promptVersion: 'v2',
    });
  });

  it('keeps equal scores in the order the postings were saved', async () => {
    const first = await addPosting('Saved first');
    const second = await addPosting('Saved second');
    // Scored in the opposite order, to show the score's age doesn't decide it.
    await addScore(second.id, 'v1', 55);
    await addScore(first.id, 'v1', 55);

    const response = await listScored();

    expect(titles(response.body)).toEqual(['Saved first', 'Saved second']);
  });

  it('shows the pipeline status of a posting I have acted on', async () => {
    const applied = await addPosting('Applied');
    const untouched = await addPosting('Untouched');
    await addScore(applied.id, 'v1', 70);
    await addScore(untouched.id, 'v1', 60);
    await request(app.getHttpServer())
      .patch(`/pipeline/${applied.id}`)
      .send({ status: 'applied' })
      .expect(200);

    const response = await listScored();

    const statuses = (response.body as { status: string }[]).map(
      (row) => row.status,
    );
    expect(statuses).toEqual(['applied', 'found']);
  });
});
