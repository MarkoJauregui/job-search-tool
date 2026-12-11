import { Injectable, NotFoundException } from '@nestjs/common';
import type { JobPosting } from '../generated/prisma/client.js';
import { STARTING_STATUS } from '../pipeline/pipeline-status.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  POSTING_DETAIL_SELECT,
  POSTING_SUMMARY_SELECT,
  type LatestScore,
  type LatestScoreDetail,
  type PostingDetail,
  type PostingSummary,
} from './posting-summary.js';

// Hard cap until the list gets real pagination and filters.
const MAX_POSTINGS = 100;

// Same field names as a pipeline entry (GET /pipeline), minus notes and history.
export interface ScoredPostingView {
  posting: PostingSummary;
  latestScore: LatestScore;
  status: string;
}

export interface ScoredPostingDetailView {
  posting: PostingDetail;
  latestScore: LatestScoreDetail;
  status: string;
}

// Pick, not Omit, so a column added to JobPosting later doesn't become
// required in every fetcher.
export type PostingInput = Pick<
  JobPosting,
  | 'source'
  | 'externalId'
  | 'company'
  | 'title'
  | 'location'
  | 'locations'
  | 'workplaceType'
  | 'seniority'
  | 'url'
  | 'description'
  | 'postedAt'
> &
  // Only sources that send an expiry date set it.
  Partial<Pick<JobPosting, 'expiresAt'>>;

export interface UpsertResult {
  created: number;
  updated: number;
}

// Same as the unique index on (source, externalId).
function postingKey(posting: { source: string; externalId: string }): string {
  return `${posting.source}:${posting.externalId}`;
}

@Injectable()
export class PostingsService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<JobPosting[]> {
    return this.prisma.jobPosting.findMany({
      orderBy: { createdAt: 'desc' },
      take: MAX_POSTINGS,
    });
  }

  // No cap: scoring costs money, so this list grows slowly.
  async listScored(): Promise<ScoredPostingView[]> {
    const rows = await this.prisma.jobPosting.findMany({
      where: { scores: { some: {} } },
      // Ties keep this order, because the sort below is stable.
      orderBy: { id: 'asc' },
      select: {
        ...POSTING_SUMMARY_SELECT,
        pipelineEntry: { select: { status: true } },
      },
    });

    // Sorted here, not in the query: Prisma can't order postings by a field
    // of their newest score.
    return rows
      .map(({ scores, pipelineEntry, ...posting }) => ({
        posting,
        // Always there: the `where` above only lets scored postings through.
        latestScore: scores[0],
        status: pipelineEntry?.status ?? STARTING_STATUS,
      }))
      .sort((a, b) => b.latestScore.score - a.latestScore.score);
  }

  // No score means "not found", like in the ranked list: the page is built
  // around the score.
  async getScored(id: number): Promise<ScoredPostingDetailView> {
    const row = await this.prisma.jobPosting.findUnique({
      where: { id },
      select: {
        ...POSTING_DETAIL_SELECT,
        pipelineEntry: { select: { status: true } },
      },
    });
    if (!row) throw new NotFoundException(`Posting ${id} not found`);

    const { scores, pipelineEntry, ...posting } = row;
    if (scores.length === 0) {
      throw new NotFoundException(`Posting ${id} has no score yet`);
    }
    return {
      posting,
      latestScore: scores[0],
      status: pipelineEntry?.status ?? STARTING_STATUS,
    };
  }

  async upsertMany(input: PostingInput[]): Promise<UpsertResult> {
    // Same posting twice in one batch: keep the last copy.
    const postings = [
      ...new Map(
        input.map((posting) => [postingKey(posting), posting]),
      ).values(),
    ];

    // Only used to report how many are new. The upsert below does the dedupe.
    const existing = await this.prisma.jobPosting.findMany({
      where: {
        OR: postings.map(({ source, externalId }) => ({ source, externalId })),
      },
      select: { source: true, externalId: true },
    });
    const existingKeys = new Set(existing.map(postingKey));

    // One transaction, so a failure halfway through writes nothing.
    await this.prisma.$transaction(
      postings.map((posting) =>
        this.prisma.jobPosting.upsert({
          where: {
            source_externalId: {
              source: posting.source,
              externalId: posting.externalId,
            },
          },
          create: posting,
          // Not createdAt, so it keeps the first-seen date.
          update: {
            company: posting.company,
            title: posting.title,
            location: posting.location,
            locations: posting.locations,
            workplaceType: posting.workplaceType,
            seniority: posting.seniority,
            url: posting.url,
            description: posting.description,
            postedAt: posting.postedAt,
            // Undefined for sources without it, which leaves the column alone.
            expiresAt: posting.expiresAt,
          },
        }),
      ),
    );

    const created = postings.filter(
      (posting) => !existingKeys.has(postingKey(posting)),
    ).length;
    return { created, updated: postings.length - created };
  }

  // Removes one source's postings whose expiry date has passed, with their
  // scores. A posting with a pipeline entry stays: that's my application
  // history, and the schema refuses to delete it anyway.
  async deleteExpired(source: string, now: Date): Promise<number> {
    const { count } = await this.prisma.jobPosting.deleteMany({
      where: { source, expiresAt: { lte: now }, pipelineEntry: { is: null } },
    });
    return count;
  }
}
