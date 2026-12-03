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

// Any posting works. It's only here to capture the template around the fields.
const examplePosting: PostingToScore = {
  company: 'Acme',
  title: 'Software Engineer',
  locations: ['Remote'],
  workplaceType: 'Remote',
  description: 'Build things.',
};

// A short hash of everything Claude sees except the profile, plus the settings
// that change how it answers. The schema is the one the SDK actually sends,
// descriptions included, so an SDK upgrade that changes what Claude is shown
// trips this too.
//
// profile.md is git-ignored and different on every machine, so a placeholder
// stands in for it. An edit to the profile doesn't trip this.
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
  // A reminder, not a lock. If this fails, something that shapes a score
  // changed: bump PROMPT_VERSION in scoring-config.ts, then update the
  // snapshot with `pnpm test -u`. Both values sit side by side, so a new
  // fingerprint under an old version stands out in the diff.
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
