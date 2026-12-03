// Bump PROMPT_VERSION when anything that decides what a score means changes:
// - SCORING_MODEL or SCORING_EFFORT below
// - the system prompt or the posting template (scoring-prompt.ts)
// - profile.md
// - the response schema, descriptions included (score-output.ts)
// `pnpm score` skips postings that already have a score for the current
// version, so without a bump nothing gets rescored. scoring-config.spec.ts
// fails when any of these change, as a reminder. All but profile.md: it's
// git-ignored, so no test can see it change.
export const PROMPT_VERSION = 'v1';

export const SCORING_MODEL = 'claude-opus-5-5';
// How hard Claude thinks before answering. medium is this model's default.
// Higher means better judgment on borderline postings, and more output tokens.
export const SCORING_EFFORT = 'medium';
// Room for thinking plus the JSON answer. The answer itself is small.
export const MAX_TOKENS = 16_000;

// Hard ceiling per run, so a loose filter can't spend much by accident.
export const MAX_POSTINGS_PER_RUN = 30;

// USD per million tokens for claude-opus-5-5, Nov 2026, used for the cost
// estimate only. Cache writes are 1.25x input (5-minute cache), cache reads
// are 0.05x. If a refusal fallback hands a request to another model, the
// estimate is off for that request.
export const PRICE_PER_MILLION_TOKENS = {
  input: 4,
  output: 20,
  cacheWrite: 5,
  cacheRead: 0.2,
} as const;
