import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { todayIn } from '../src/pipeline/calendar-date.js';
import { HOME_TIME_ZONE } from '../src/pipeline/pipeline-status.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearPostings } from './test-db.js';

describe('Pipeline API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const today = todayIn(HOME_TIME_ZONE);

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
        source: 'ashby',
        externalId: title,
        company: 'Acme',
        title,
        location: 'Remote, Argentina',
        locations: ['Argentina'],
        workplaceType: 'Remote',
        url: `https://jobs.ashbyhq.com/acme/${encodeURIComponent(title)}`,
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

  const patch = (postingId: number | string, body: object) =>
    request(app.getHttpServer()).patch(`/pipeline/${postingId}`).send(body);
  const list = (query = '') =>
    request(app.getHttpServer()).get(`/pipeline${query}`);

  describe('PATCH /pipeline/:postingId', () => {
    it('starts tracking a posting the first time its status is set', async () => {
      const posting = await addPosting();

      const response = await patch(posting.id, { status: 'applied' }).expect(
        200,
      );

      expect(response.body).toMatchObject({
        status: 'applied',
        notes: null,
        history: [{ status: 'applied', changedOn: today }],
        posting: {
          id: posting.id,
          source: 'ashby',
          company: 'Acme',
          title: 'Full Stack Engineer',
          location: 'Remote, Argentina',
          workplaceType: 'Remote',
          seniority: null,
          url: posting.url,
        },
        latestScore: null,
      });
    });

    it("leaves the posting's description out of the answer", async () => {
      const posting = await addPosting();

      const response = await patch(posting.id, { status: 'applied' });

      expect(response.body.posting).not.toHaveProperty('description');
    });

    it('records the day a status change happened when it is given', async () => {
      const posting = await addPosting();

      const response = await patch(posting.id, {
        status: 'applied',
        changedOn: '2026-11-04',
      }).expect(200);

      expect(response.body.history).toEqual([
        { status: 'applied', changedOn: '2026-11-04' },
      ]);
    });

    it('keeps every status change, oldest first', async () => {
      const posting = await addPosting();
      await patch(posting.id, { status: 'applied', changedOn: '2026-11-04' });

      const response = await patch(posting.id, { status: 'interview' });

      expect(response.body.status).toBe('interview');
      expect(response.body.history).toEqual([
        { status: 'applied', changedOn: '2026-11-04' },
        { status: 'interview', changedOn: today },
      ]);
    });

    it('orders history by the day it happened, but keeps the status set last', async () => {
      const posting = await addPosting();
      await patch(posting.id, { status: 'applied', changedOn: '2026-11-10' });

      const response = await patch(posting.id, {
        status: 'shortlisted',
        changedOn: '2026-11-08',
      });

      expect(response.body.history).toEqual([
        { status: 'shortlisted', changedOn: '2026-11-08' },
        { status: 'applied', changedOn: '2026-11-10' },
      ]);
      // The status is the last one set, not the one with the latest day, so
      // here it no longer matches the end of the history.
      expect(response.body.status).toBe('shortlisted');
    });

    it('adds no history when the status is the one it already has', async () => {
      const posting = await addPosting();
      await patch(posting.id, { status: 'applied', changedOn: '2026-11-04' });

      const response = await patch(posting.id, { status: 'applied' });

      expect(response.body.history).toEqual([
        { status: 'applied', changedOn: '2026-11-04' },
      ]);
    });

    it('saves notes on an untracked posting as found, with no history', async () => {
      const posting = await addPosting();

      const response = await patch(posting.id, {
        notes: 'Looks interesting',
      }).expect(200);

      expect(response.body).toMatchObject({
        status: 'found',
        notes: 'Looks interesting',
        history: [],
      });
    });

    it('changes notes without touching the status or its history', async () => {
      const posting = await addPosting();
      await patch(posting.id, { status: 'applied', changedOn: '2026-11-04' });

      const response = await patch(posting.id, { notes: 'Recruiter replied' });

      expect(response.body).toMatchObject({
        status: 'applied',
        notes: 'Recruiter replied',
        history: [{ status: 'applied', changedOn: '2026-11-04' }],
      });
    });

    it('changes the status without touching the notes', async () => {
      const posting = await addPosting();
      await patch(posting.id, { status: 'applied', notes: 'Sent the CV' });

      const response = await patch(posting.id, { status: 'interview' });

      expect(response.body.notes).toBe('Sent the CV');
    });

    it('clears notes when they are sent as null', async () => {
      const posting = await addPosting();
      await patch(posting.id, { status: 'applied', notes: 'Sent the CV' });

      const response = await patch(posting.id, { notes: null });

      expect(response.body.notes).toBeNull();
    });

    it('answers 404 for a posting that does not exist, and tracks nothing', async () => {
      const response = await patch(999, { status: 'applied' }).expect(404);

      expect(response.body.message).toBe('Posting 999 not found');
      expect(await prisma.pipelineEntry.count()).toBe(0);
    });

    it('answers 400 for a status that is not in the pipeline', async () => {
      const posting = await addPosting();

      const response = await patch(posting.id, { status: 'hired' }).expect(400);

      expect(response.body.message[0]).toMatch(/^status: /);
      expect(await prisma.pipelineEntry.count()).toBe(0);
    });

    it('answers 400 for an empty body', async () => {
      const posting = await addPosting();

      const response = await patch(posting.id, {}).expect(400);

      expect(response.body.message).toEqual(['Send a status, notes, or both']);
    });

    it('answers 400 for an id that is not a number', async () => {
      await patch('abc', { status: 'applied' }).expect(400);
    });
  });

  describe('GET /pipeline', () => {
    it('is empty until a posting is tracked', async () => {
      await addPosting();

      const response = await list().expect(200);

      expect(response.body).toEqual([]);
    });

    it('lists tracked postings with their newest score', async () => {
      const posting = await addPosting();
      await addScore(posting.id, 'v1', 40);
      await addScore(posting.id, 'v2', 70);
      await patch(posting.id, { status: 'applied', changedOn: '2026-11-04' });

      const response = await list().expect(200);

      expect(response.body).toHaveLength(1);
      expect(response.body[0]).toMatchObject({
        status: 'applied',
        history: [{ status: 'applied', changedOn: '2026-11-04' }],
        posting: { id: posting.id, company: 'Acme' },
        latestScore: {
          score: 70,
          seniorityFit: 'stretch',
          promptVersion: 'v2',
        },
      });
    });

    it('puts the most recently changed entry first', async () => {
      const first = await addPosting('Backend Engineer');
      const second = await addPosting('Frontend Engineer');
      await patch(first.id, { status: 'applied' });
      await patch(second.id, { status: 'applied' });
      await patch(first.id, { notes: 'Changed last' });

      const response = await list();

      const ids = (response.body as { posting: { id: number } }[]).map(
        (entry) => entry.posting.id,
      );
      expect(ids).toEqual([first.id, second.id]);
    });

    it('filters by status', async () => {
      const applied = await addPosting('Backend Engineer');
      const shortlisted = await addPosting('Frontend Engineer');
      await patch(applied.id, { status: 'applied' });
      await patch(shortlisted.id, { status: 'shortlisted' });

      const response = await list('?status=shortlisted').expect(200);

      expect(response.body).toHaveLength(1);
      expect(response.body[0].posting.id).toBe(shortlisted.id);
    });

    it('answers 400 for a status filter that is not in the pipeline', async () => {
      await list('?status=nope').expect(400);
    });
  });

  it('refuses to delete a posting that has a pipeline entry', async () => {
    const posting = await addPosting();
    await patch(posting.id, { status: 'applied' });

    await expect(
      prisma.jobPosting.delete({ where: { id: posting.id } }),
    ).rejects.toThrow();
    expect(await prisma.jobPosting.count()).toBe(1);
  });
});
