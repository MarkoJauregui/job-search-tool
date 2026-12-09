import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  ClaudeClient,
  ClaudeSetupError,
  type ClaudeReply,
} from '../src/scoring/claude.client.js';
import { ProfileFile, ProfileSetupError } from '../src/scoring/profile-file.js';
import {
  MAX_POSTINGS_PER_RUN,
  PROMPT_VERSION,
} from '../src/scoring/scoring-config.js';
import { ScoringService } from '../src/scoring/scoring.service.js';
import { clearPostings } from './test-db.js';

const byNumber = (a: number, b: number) => a - b;

const usage = {
  inputTokens: 1000,
  outputTokens: 500,
  cacheReadTokens: 2000,
  cacheWriteTokens: 0,
};

// Stands in for the Claude API only. Prompt building, validation and saving
// stay real. Scores each posting from a number in its title ("Software
// Engineer 70" scores 70). A title containing "BROKEN" gets a reply that
// fails validation.
class FakeClaudeClient implements Pick<ClaudeClient, 'complete'> {
  calls = 0;
  // Set to make every call fail the way a missing API key would.
  setupError: ClaudeSetupError | null = null;

  complete(_system: string, user: string): Promise<ClaudeReply> {
    this.calls++;
    if (this.setupError) return Promise.reject(this.setupError);
    const title = /^Title: (.*)$/m.exec(user)?.[1] ?? '';
    const score = Number(/\d+/.exec(title)?.[0] ?? 50);
    const output = {
      score: title.includes('BROKEN') ? 'high' : score,
      seniorityFit: 'good',
      reasons: [`Reason for ${title}`],
      gaps: ['Go'],
      frameworks: ['React', 'Nest.js'],
    };
    return Promise.resolve({
      text: JSON.stringify(output),
      stopReason: 'end_turn',
      model: 'claude-opus-5-5',
      usage,
    });
  }
}

// Stands in for profile.md, which is git-ignored and may not be on disk.
class FakeProfileFile extends ProfileFile {
  // Set to make every read fail the way a missing file would.
  missing = false;

  override read(): string {
    if (this.missing) throw new ProfileSetupError("Can't read profile.md");
    return 'A candidate made up for the tests.';
  }
}

describe('ScoringService', () => {
  const fakeClaude = new FakeClaudeClient();
  const fakeProfile = new FakeProfileFile();
  let moduleRef: TestingModule;
  let scoring: ScoringService;
  let prisma: PrismaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ClaudeClient)
      .useValue(fakeClaude)
      .overrideProvider(ProfileFile)
      .useValue(fakeProfile)
      .compile();
    await moduleRef.init();
    scoring = moduleRef.get(ScoringService);
    prisma = moduleRef.get(PrismaService);
  });

  beforeEach(async () => {
    await clearPostings(prisma);
    fakeClaude.calls = 0;
    fakeClaude.setupError = null;
    fakeProfile.missing = false;
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  // Passes the pre-filter unless the test overrides title or locations.
  async function addPosting(
    title: string,
    overrides: {
      locations?: string[];
      postedAt?: Date;
      seniority?: string;
      description?: string | null;
    } = {},
  ) {
    return prisma.jobPosting.create({
      data: {
        source: 'ashby',
        externalId: title,
        company: 'Acme',
        title,
        locations: overrides.locations ?? ['Remote, Global'],
        workplaceType: 'Remote',
        url: `https://jobs.ashbyhq.com/acme/${encodeURIComponent(title)}`,
        description:
          overrides.description === undefined
            ? 'Build things with TypeScript.'
            : overrides.description,
        postedAt: overrides.postedAt ?? null,
        seniority: overrides.seniority ?? null,
      },
    });
  }

  // "senior" goes to Claude now, "expert" is still dropped (prefilter-rules.ts).
  it('does not pay to score a posting its source labels expert', async () => {
    await addPosting('Full Stack Developer', { seniority: 'expert' });
    const midLevel = await addPosting('Full Stack Engineer', {
      seniority: 'semi_senior',
    });

    const summary = await scoring.run();

    expect(summary).toMatchObject({ totalPostings: 2, passedPrefilter: 1 });
    expect(fakeClaude.calls).toBe(1);
    const saved = await prisma.jobScore.findMany();
    expect(saved.map((row) => row.jobPostingId)).toEqual([midLevel.id]);
  });

  it('does not pay to score a posting with no description', async () => {
    await addPosting('Full Stack Developer', { description: null });
    const described = await addPosting('Full Stack Engineer');

    const summary = await scoring.run();

    expect(summary).toMatchObject({ totalPostings: 2, passedPrefilter: 1 });
    expect(fakeClaude.calls).toBe(1);
    const saved = await prisma.jobScore.findMany();
    expect(saved.map((row) => row.jobPostingId)).toEqual([described.id]);
  });

  it('scores postings that pass the pre-filter and saves the results', async () => {
    const posting = await addPosting('Software Engineer 72');
    await addPosting('Account Executive');
    await addPosting('Full Stack Engineer', { locations: ['United States'] });

    const summary = await scoring.run();

    expect(summary).toMatchObject({
      totalPostings: 3,
      passedPrefilter: 1,
      alreadyScored: 0,
      scored: 1,
      failed: [],
      usage,
    });
    expect(fakeClaude.calls).toBe(1);
    const saved = await prisma.jobScore.findMany();
    expect(saved).toEqual([
      expect.objectContaining({
        jobPostingId: posting.id,
        promptVersion: PROMPT_VERSION,
        model: 'claude-opus-5-5',
        score: 72,
        seniorityFit: 'good',
        reasons: ['Reason for Software Engineer 72'],
        gaps: ['Go'],
        frameworks: ['React', 'Nest.js'],
        inputTokens: 1000,
        outputTokens: 500,
        cacheReadTokens: 2000,
        cacheWriteTokens: 0,
      }),
    ]);
  });

  it('skips postings already scored with the current prompt version', async () => {
    const scored = await addPosting('Software Engineer 60');
    const scoredWithOldPrompt = await addPosting('Software Engineer 65');
    const fresh = await addPosting('Software Engineer 70');
    const existing = {
      model: 'claude-opus-5-5',
      score: 1,
      seniorityFit: 'good',
      reasons: ['Earlier score'],
      gaps: [],
      frameworks: [],
      ...usage,
    };
    await prisma.jobScore.createMany({
      data: [
        { ...existing, jobPostingId: scored.id, promptVersion: PROMPT_VERSION },
        {
          ...existing,
          jobPostingId: scoredWithOldPrompt.id,
          promptVersion: 'v0',
        },
      ],
    });

    const summary = await scoring.run();

    expect(summary).toMatchObject({ alreadyScored: 1, scored: 2 });
    expect(fakeClaude.calls).toBe(2);
    const current = await prisma.jobScore.findMany({
      where: { promptVersion: PROMPT_VERSION },
    });
    expect(current.map((row) => row.jobPostingId).sort(byNumber)).toEqual(
      [scored.id, scoredWithOldPrompt.id, fresh.id].sort(byNumber),
    );
    // The earlier score for this version is left alone, not rescored.
    expect(current.find((row) => row.jobPostingId === scored.id)?.score).toBe(
      1,
    );
  });

  it('a second run scores nothing new', async () => {
    await addPosting('Software Engineer 72');
    await scoring.run();
    fakeClaude.calls = 0;

    const summary = await scoring.run();

    expect(summary).toMatchObject({ alreadyScored: 1, scored: 0 });
    expect(fakeClaude.calls).toBe(0);
  });

  it('reports a bad reply, saves nothing for it, and keeps going', async () => {
    const broken = await addPosting('Software Engineer BROKEN');
    await addPosting('Software Engineer 80');

    const summary = await scoring.run();

    expect(summary.scored).toBe(1);
    expect(summary.failed).toEqual([
      {
        postingId: broken.id,
        title: 'Software Engineer BROKEN',
        error: expect.stringContaining('score'),
      },
    ]);
    // Claude still billed for the bad reply, so it counts toward the total.
    expect(summary.usage.inputTokens).toBe(2 * usage.inputTokens);
    expect(await prisma.jobScore.count()).toBe(1);
  });

  it('stops the run on a setup error instead of failing every posting', async () => {
    await addPosting('Software Engineer 70');
    await addPosting('Software Engineer 80');
    fakeClaude.setupError = new ClaudeSetupError(
      'ANTHROPIC_API_KEY is not set',
    );

    await expect(scoring.run()).rejects.toThrow('ANTHROPIC_API_KEY is not set');
    expect(fakeClaude.calls).toBe(1);
  });

  it('stops the run before calling Claude when the profile is missing', async () => {
    await addPosting('Software Engineer 70');
    await addPosting('Software Engineer 80');
    fakeProfile.missing = true;

    await expect(scoring.run()).rejects.toThrow(ProfileSetupError);
    expect(fakeClaude.calls).toBe(0);
    expect(await prisma.jobScore.count()).toBe(0);
  });

  it('scores at most `limit` postings, newest first', async () => {
    await addPosting('Software Engineer 10', {
      postedAt: new Date('2026-09-01'),
    });
    await addPosting('Software Engineer 20', {
      postedAt: new Date('2026-11-01'),
    });
    await addPosting('Software Engineer 30', {
      postedAt: new Date('2026-10-01'),
    });

    const summary = await scoring.run({ limit: 2 });

    expect(summary.scored).toBe(2);
    const saved = await prisma.jobScore.findMany({ select: { score: true } });
    expect(saved.map((row) => row.score).sort(byNumber)).toEqual([20, 30]);
  });

  it.each([0, MAX_POSTINGS_PER_RUN + 1])(
    'refuses a limit of %i',
    async (limit) => {
      await expect(scoring.run({ limit })).rejects.toThrow(RangeError);
      expect(fakeClaude.calls).toBe(0);
    },
  );

  it('a dry run lists what it would score without calling Claude', async () => {
    await addPosting('Software Engineer 72');

    const summary = await scoring.run({ dryRun: true });

    expect(summary.scored).toBe(0);
    expect(summary.selected).toEqual([
      { company: 'Acme', title: 'Software Engineer 72' },
    ]);
    expect(fakeClaude.calls).toBe(0);
    expect(await prisma.jobScore.count()).toBe(0);
  });

  it('lists the top scores for the current prompt version', async () => {
    await addPosting('Software Engineer 55');
    await addPosting('Software Engineer 90');
    await addPosting('Software Engineer 75');
    await scoring.run();

    const top = await scoring.topScores(2);

    expect(top.map((row) => [row.score, row.jobPosting.title])).toEqual([
      [90, 'Software Engineer 90'],
      [75, 'Software Engineer 75'],
    ]);
  });
});
