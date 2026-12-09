import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { createHash } from 'node:crypto';
import { scoreOutputSchema } from './score-output.js';
import {
  PROMPT_VERSION,
  SCORING_EFFORT,
  SCORING_MODEL,
} from './scoring-config.js';
import {
  buildPostingMessage,
  buildSystemPrompt,
  type PostingToScore,
} from './scoring-prompt.js';

// Any posting works; it only captures the template around the fields.
const examplePosting: PostingToScore = {
  company: 'Acme',
  title: 'Software Engineer',
  locations: ['Remote'],
  workplaceType: 'Remote',
  description: 'Build things.',
};

// Uses the schema as the SDK sends it, so an SDK upgrade trips this too.
// profile.md is git-ignored, so a placeholder stands in for it.
function scoringFingerprint(): string {
  const inputs = [
    SCORING_MODEL,
    SCORING_EFFORT,
    buildSystemPrompt('The profile goes here.'),
    buildPostingMessage(examplePosting),
    betaZodOutputFormat(scoreOutputSchema).schema,
  ];
  return createHash('sha256')
    .update(JSON.stringify(inputs))
    .digest('hex')
    .slice(0, 12);
}

describe('PROMPT_VERSION', () => {
  // If this fails, bump PROMPT_VERSION in scoring-config.ts, then run
  // `pnpm test -u`. A new fingerprint under an old version stands out in diffs.
  it('changes whenever what Claude sees changes', () => {
    expect({
      PROMPT_VERSION,
      fingerprint: scoringFingerprint(),
    }).toMatchInlineSnapshot(`
      {
        "PROMPT_VERSION": "v1",
        "fingerprint": "752ad1742b63",
      }
    `);
  });
});
