import { Injectable } from '@nestjs/common';
import type { JobPosting } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Hard cap until the list gets real pagination and filters.
const MAX_POSTINGS = 100;

// What a fetcher hands over: the columns that come from the source. Named one
// by one (Pick, not Omit), so a column added to JobPosting later doesn't
// become required in every fetcher.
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
>;

export interface UpsertResult {
  created: number;
  updated: number;
}

// The dedupe key, same as the unique index on (source, externalId).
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

  // Inserts new postings and updates ones we already have, so running a
  // fetcher twice never creates duplicates.
  async upsertMany(input: PostingInput[]): Promise<UpsertResult> {
    // If the same posting shows up twice in one batch, keep the last copy.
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
          // Everything except the dedupe key. createdAt keeps the first-seen date.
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
          },
        }),
      ),
    );

    const created = postings.filter(
      (posting) => !existingKeys.has(postingKey(posting)),
    ).length;
    return { created, updated: postings.length - created };
  }
}
