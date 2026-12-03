import { NestFactory } from '@nestjs/core';
import { parseArgs } from 'node:util';
import { AppModule } from '../app.module.js';
import { ClaudeSetupError } from './claude.client.js';
import { ProfileSetupError } from './profile-file.js';
import { MAX_POSTINGS_PER_RUN, PROMPT_VERSION } from './scoring-config.js';
import { ScoringService } from './scoring.service.js';

// Scores unscored postings once and exits: `pnpm score`.
//   pnpm score --dry-run    show what would be scored, no Claude calls
//   pnpm score --limit 3    score at most 3 (default and max: 30)
const { values } = parseArgs({
  options: {
    limit: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
  },
});
const limit = values.limit === undefined ? undefined : Number(values.limit);
// ScoringService checks this too. Checking here, before anything starts,
// gives a bad --limit one line instead of a stack trace.
if (
  limit !== undefined &&
  !(Number.isInteger(limit) && limit >= 1 && limit <= MAX_POSTINGS_PER_RUN)
) {
  console.error(
    `--limit must be a whole number from 1 to ${MAX_POSTINGS_PER_RUN}`,
  );
  process.exit(1);
}

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error', 'warn'],
});

try {
  const scoring = app.get(ScoringService);
  const dryRun = values['dry-run'];
  const summary = await scoring.run({
    limit,
    dryRun,
    onProgress: (line) => console.log(line),
  });

  console.log(
    `\n${summary.totalPostings} postings, ${summary.passedPrefilter} passed the pre-filter, ` +
      `${summary.alreadyScored} already scored with ${PROMPT_VERSION}. ` +
      `${dryRun ? 'Would score' : 'Picked'} ${summary.selected.length} ` +
      `(cap ${limit ?? MAX_POSTINGS_PER_RUN}).`,
  );

  if (dryRun) {
    for (const { company, title } of summary.selected) {
      console.log(`  ${company}: ${title}`);
    }
  } else {
    const { usage } = summary;
    console.log(
      `Scored ${summary.scored}, failed ${summary.failed.length}.\n` +
        `Tokens: ${usage.inputTokens} input, ${usage.cacheWriteTokens} cache write, ` +
        `${usage.cacheReadTokens} cache read, ${usage.outputTokens} output (includes thinking).\n` +
        `Estimated cost: $${summary.estimatedCostUsd.toFixed(2)}`,
    );

    console.log(`\nTop 10 (${PROMPT_VERSION}):`);
    for (const row of await scoring.topScores(10)) {
      console.log(
        `\n${row.score}  ${row.seniorityFit}  ${row.jobPosting.company}: ${row.jobPosting.title}`,
      );
      for (const reason of row.reasons) console.log(`    - ${reason}`);
      if (row.gaps.length > 0) console.log(`    gaps: ${row.gaps.join(', ')}`);
      console.log(`    ${row.jobPosting.url}`);
    }

    if (summary.failed.length > 0) process.exitCode = 1;
  }
} catch (error) {
  // A missing or wrong key, or a missing profile, gets one line, not a stack
  // trace.
  const isSetupProblem =
    error instanceof ClaudeSetupError || error instanceof ProfileSetupError;
  if (!isSetupProblem) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await app.close();
}
