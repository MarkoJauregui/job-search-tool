import type { ClaudeClient, ClaudeReply } from './claude.client.js';
import { ProfileFile, ProfileSetupError } from './profile-file.js';
import { ScorerService, type PostingToScore } from './scorer.service.js';
import type { TokenUsage } from './usage.js';

const usage: TokenUsage = {
  inputTokens: 1200,
  outputTokens: 800,
  cacheReadTokens: 1500,
  cacheWriteTokens: 0,
};

const validOutput = {
  score: 81,
  seniorityFit: 'good',
  reasons: ['Nest.js and Postgres backend', 'Hires remote worldwide'],
  gaps: [],
  frameworks: ['Nest.js', 'PostgreSQL'],
};

const posting: PostingToScore = {
  company: 'Supabase',
  title: 'Software Engineer - Auth',
  locations: ['Remote, Global'],
  workplaceType: 'Remote',
  description: 'Build auth with TypeScript and Postgres.',
};

// Stands in for the real Claude client and records what it was sent.
class FakeClaude implements Pick<ClaudeClient, 'complete'> {
  calls: { system: string; user: string }[] = [];
  constructor(private readonly reply: Partial<ClaudeReply>) {}

  complete(system: string, user: string): Promise<ClaudeReply> {
    this.calls.push({ system, user });
    return Promise.resolve({
      text: JSON.stringify(validOutput),
      stopReason: 'end_turn',
      model: 'claude-opus-5-5',
      usage,
      ...this.reply,
    });
  }
}

const profileText = `<!-- A note for whoever edits the file. -->

# Candidate profile

## Skills he can defend

TypeScript and PostgreSQL.
`;

// Stands in for profile.md, which is git-ignored and may not be on disk.
class FakeProfile extends ProfileFile {
  missing = false;

  override read(): string {
    if (this.missing) throw new ProfileSetupError("Can't read profile.md");
    return profileText;
  }
}

function scorerWith(reply: Partial<ClaudeReply> = {}) {
  const claude = new FakeClaude(reply);
  const profile = new FakeProfile();
  return {
    claude,
    profile,
    scorer: new ScorerService(claude as unknown as ClaudeClient, profile),
  };
}

describe('ScorerService', () => {
  it('returns the validated score, the model and the tokens used', async () => {
    const { scorer } = scorerWith();
    await expect(scorer.score(posting)).resolves.toEqual({
      ok: true,
      output: validOutput,
      model: 'claude-opus-5-5',
      usage,
    });
  });

  it('sends the posting as data and the profile in the system prompt', async () => {
    const { scorer, claude } = scorerWith();
    await scorer.score(posting);

    const [{ system, user }] = claude.calls;
    expect(system).toContain('<candidate_profile>');
    expect(system).toContain(
      '<candidate_profile>\n# Candidate profile\n\n## Skills he can defend\n\nTypeScript and PostgreSQL.\n</candidate_profile>',
    );
    // The profile's HTML comment is for humans, not Claude.
    expect(system).not.toContain('<!--');
    expect(system).not.toContain('A note for whoever edits the file.');
    expect(user).toMatch(/^<job_posting>[\s\S]*<\/job_posting>$/);
    expect(user).toContain('Title: Software Engineer - Auth');
    expect(user).toContain('Locations: Remote, Global');
    expect(user).toContain('Build auth with TypeScript and Postgres.');
  });

  it('throws without calling Claude when the profile is missing', async () => {
    const { scorer, claude, profile } = scorerWith();
    profile.missing = true;

    await expect(scorer.score(posting)).rejects.toThrow(ProfileSetupError);
    expect(claude.calls).toEqual([]);
  });

  it('says so when the posting has no location or description', async () => {
    const { scorer, claude } = scorerWith();
    await scorer.score({
      ...posting,
      locations: [],
      workplaceType: null,
      description: null,
    });

    const [{ user }] = claude.calls;
    expect(user).toContain('Locations: not listed');
    expect(user).toContain('Workplace type: not listed');
    expect(user).toContain('No description provided.');
  });

  it('fails a reply that is not valid JSON, but keeps its token count', async () => {
    const { scorer } = scorerWith({ text: 'I think this is a 7/10.' });
    await expect(scorer.score(posting)).resolves.toEqual({
      ok: false,
      error: 'Claude did not return valid JSON',
      usage,
    });
  });

  it('fails a reply that breaks the schema', async () => {
    const { scorer } = scorerWith({
      text: JSON.stringify({ ...validOutput, score: 140 }),
    });
    const result = await scorer.score(posting);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain('score');
  });

  it('fails a refusal instead of parsing it', async () => {
    const { scorer } = scorerWith({ stopReason: 'refusal', text: '' });
    await expect(scorer.score(posting)).resolves.toMatchObject({
      ok: false,
      error: 'Claude declined to score this posting',
      usage,
    });
  });

  it('fails a reply cut off by the token limit', async () => {
    const { scorer } = scorerWith({ stopReason: 'max_tokens', text: '{"sco' });
    await expect(scorer.score(posting)).resolves.toMatchObject({
      ok: false,
      error: 'Claude hit the token limit before finishing',
    });
  });
});
