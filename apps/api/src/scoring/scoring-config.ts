// Bump PROMPT_VERSION when anything that shapes a score changes: SCORING_MODEL,
// SCORING_EFFORT, scoring-prompt.ts, score-output.ts (descriptions too) or
// profile.md. `pnpm score` skips postings already scored at this version.
// scoring-config.spec.ts flags every change except profile.md (git-ignored).
export const PROMPT_VERSION = 'v1';

export const SCORING_MODEL = 'claude-opus-5-5';
// Higher means better judgment on borderline postings, and more output tokens.
export const SCORING_EFFORT = 'medium';
// Room for thinking plus the JSON answer.
export const MAX_TOKENS = 16_000;

// So a loose filter can't spend much by accident: about $2 at ~2¢ a posting.
export const MAX_POSTINGS_PER_RUN = 100;

// claude-opus-5-5 prices, Nov 2026, for the cost estimate only. cacheWrite
// assumes the 5-minute cache. Off for requests a refusal fallback reroutes.
export const PRICE_PER_MILLION_TOKENS = {
  input: 4,
  output: 20,
  cacheWrite: 5,
  cacheRead: 0.2,
} as const;
