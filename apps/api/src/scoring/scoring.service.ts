import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ClaudeSetupError } from './claude.client.js';
import { passesPrefilter } from './prefilter.js';
import { ProfileSetupError } from './profile-file.js';
import { ScorerService } from './scorer.service.js';
import { MAX_POSTINGS_PER_RUN, PROMPT_VERSION } from './scoring-config.js';
import {
  addUsage,
  estimateCostUsd,
  NO_USAGE,
  type TokenUsage,
} from './usage.js';

export interface ScoreRunOptions {
  // How many postings to score this run. 1 to MAX_POSTINGS_PER_RUN.
  limit?: number;
  // Pick the postings and report them, without calling Claude.
  dryRun?: boolean;
  // Called once per posting, for the command's progress output.
  onProgress?: (line: string) => void;
}

export interface ScoreRunSummary {
  totalPostings: number;
  passedPrefilter: number;
  // Passed the pre-filter but already have a score for PROMPT_VERSION.
  alreadyScored: number;
  // What this run picked to score: newest first, up to the limit.
  selected: { company: string; title: string }[];
  scored: number;
  failed: { postingId: number; title: string; error: string }[];
  usage: TokenUsage;
  estimatedCostUsd: number;
}

// Decides which postings to score, scores them one at a time, and saves the
// results. One posting failing doesn't stop the run.
@Injectable()
export class ScoringService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scorer: ScorerService,
  ) {}

  async run(options: ScoreRunOptions = {}): Promise<ScoreRunSummary> {
    const limit = options.limit ?? MAX_POSTINGS_PER_RUN;
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_POSTINGS_PER_RUN) {
      throw new RangeError(
        `limit must be a whole number from 1 to ${MAX_POSTINGS_PER_RUN}, got ${limit}`,
      );
    }

    const postings = await this.prisma.jobPosting.findMany({
      // Newest first, so a capped run spends the budget on fresh jobs.
      orderBy: [{ postedAt: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }],
      // Only this version's score, if any. Older versions don't count.
      include: {
        scores: {
          where: { promptVersion: PROMPT_VERSION },
          select: { id: true },
        },
      },
    });
    const candidates = postings.filter(passesPrefilter);
    const unscored = candidates.filter(
      (posting) => posting.scores.length === 0,
    );
    const selected = unscored.slice(0, limit);

    const summary: ScoreRunSummary = {
      totalPostings: postings.length,
      passedPrefilter: candidates.length,
      alreadyScored: candidates.length - unscored.length,
      selected: selected.map(({ company, title }) => ({ company, title })),
      scored: 0,
      failed: [],
      usage: NO_USAGE,
      estimatedCostUsd: 0,
    };
    if (options.dryRun) return summary;

    // One at a time: simpler to follow, and every call after the first reads
    // the cached system prompt. ~10-20s per posting.
    for (const [index, posting] of selected.entries()) {
      const label = `[${index + 1}/${selected.length}] ${posting.company}: ${posting.title}`;
      let error: string;
      try {
        const attempt = await this.scorer.score(posting);
        summary.usage = addUsage(summary.usage, attempt.usage);
        if (attempt.ok) {
          await this.prisma.jobScore.create({
            data: {
              jobPostingId: posting.id,
              promptVersion: PROMPT_VERSION,
              model: attempt.model,
              ...attempt.output,
              ...attempt.usage,
            },
          });
          summary.scored++;
          options.onProgress?.(`${label} -> ${attempt.output.score}`);
          continue;
        }
        error = attempt.error;
      } catch (thrown) {
        // Same failure coming for every posting: stop. Scores saved so far
        // stay saved.
        if (
          thrown instanceof ClaudeSetupError ||
          thrown instanceof ProfileSetupError
        ) {
          throw thrown;
        }
        // API or database error. Unlike a bad reply, nothing was billed,
        // except when the save failed after Claude answered.
        error = thrown instanceof Error ? thrown.message : String(thrown);
      }
      summary.failed.push({
        postingId: posting.id,
        title: posting.title,
        error,
      });
      options.onProgress?.(`${label} -> failed: ${error}`);
    }

    summary.estimatedCostUsd = estimateCostUsd(summary.usage);
    return summary;
  }

  // Highest scores for the current prompt version, with their postings.
  topScores(count: number) {
    return this.prisma.jobScore.findMany({
      where: { promptVersion: PROMPT_VERSION },
      orderBy: [{ score: 'desc' }, { createdAt: 'asc' }],
      take: count,
      include: {
        jobPosting: { select: { company: true, title: true, url: true } },
      },
    });
  }
}
