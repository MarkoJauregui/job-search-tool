import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import {
  PostingsService,
  type PostingInput,
} from '../postings/postings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PipelineService } from './pipeline.service.js';
import type { SeedFile } from './seed-file.js';

// The source of a posting added by hand, from a place with no fetcher.
export const MANUAL_SOURCE = 'manual';

// One row of the table `pnpm seed:pipeline` prints.
export interface SeedResult {
  company: string;
  title: string;
  posting: 'existing' | 'created' | 'missing';
  entry: 'created' | 'kept' | 'none';
  // Where the posting stands after the run.
  status: string | null;
  error?: string;
}

interface PostingKey {
  source: string;
  externalId: string;
}

type ManualPosting = SeedFile['manual'][number];

// What the seed needs to know about a posting: what to call it in the table,
// and whether it's already tracked.
const POSTING_SELECT = {
  id: true,
  company: true,
  title: true,
  pipelineEntry: { select: { status: true } },
} satisfies Prisma.JobPostingSelect;

type SeedPosting = Prisma.JobPostingGetPayload<{
  select: typeof POSTING_SELECT;
}>;

function toPostingInput(manual: ManualPosting): PostingInput {
  return {
    source: MANUAL_SOURCE,
    // The link is the only id a hand-added posting has. It also means the
    // same link can't be added twice.
    externalId: manual.url,
    company: manual.company,
    title: manual.title,
    location: manual.location ?? null,
    locations: manual.locations,
    workplaceType: manual.workplaceType ?? null,
    seniority: null,
    url: manual.url,
    description: null,
    postedAt: null,
  };
}

// Marks the applications in a seed file as applied. It only adds what's
// missing: a posting or an entry that already exists is left exactly as it
// is, so running it again can't undo anything done since.
@Injectable()
export class PipelineSeedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly postings: PostingsService,
    private readonly pipeline: PipelineService,
  ) {}

  async seed(file: SeedFile): Promise<SeedResult[]> {
    const results: SeedResult[] = [];

    for (const application of file.existing) {
      const posting = await this.findPosting(application);
      if (posting) {
        results.push(await this.markApplied(posting, 'existing', application));
      } else {
        results.push({
          company: '?',
          title: `${application.source} / ${application.externalId}`,
          posting: 'missing',
          entry: 'none',
          status: null,
          error: 'Not in the database. Run `pnpm ingest` first.',
        });
      }
    }

    for (const application of file.manual) {
      const key = { source: MANUAL_SOURCE, externalId: application.url };
      const existing = await this.findPosting(key);
      if (existing) {
        results.push(await this.markApplied(existing, 'existing', application));
        continue;
      }
      await this.postings.upsertMany([toPostingInput(application)]);
      const created = await this.findPosting(key);
      if (!created) throw new Error(`Could not save ${application.url}`);
      results.push(await this.markApplied(created, 'created', application));
    }

    return results;
  }

  // Takes the two fields out by name: callers pass a whole application, and
  // Prisma rejects a key with anything extra on it.
  private findPosting({
    source,
    externalId,
  }: PostingKey): Promise<SeedPosting | null> {
    return this.prisma.jobPosting.findUnique({
      where: { source_externalId: { source, externalId } },
      select: POSTING_SELECT,
    });
  }

  private async markApplied(
    posting: SeedPosting,
    postingState: 'existing' | 'created',
    application: { appliedOn: string; notes?: string },
  ): Promise<SeedResult> {
    const { company, title } = posting;
    // Already tracked. It may be past "applied" by now, so don't touch it.
    if (posting.pipelineEntry) {
      return {
        company,
        title,
        posting: postingState,
        entry: 'kept',
        status: posting.pipelineEntry.status,
      };
    }

    const entry = await this.pipeline.update(posting.id, {
      status: 'applied',
      changedOn: application.appliedOn,
      notes: application.notes,
    });
    return {
      company,
      title,
      posting: postingState,
      entry: 'created',
      status: entry.status,
    };
  }
}
