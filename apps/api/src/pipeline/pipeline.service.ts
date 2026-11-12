import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { fromDateColumn, toDateColumn, todayIn } from './calendar-date.js';
import type {
  ListPipelineQuery,
  UpdatePipelineInput,
} from './pipeline.schema.js';
import { HOME_TIME_ZONE, type PipelineStatus } from './pipeline-status.js';

// What a posting counts as before it has an entry.
const STARTING_STATUS: PipelineStatus = 'found';

// What gets loaded with every entry: the posting without its description
// (long, and a list doesn't need it), its newest score, and the history.
const ENTRY_INCLUDE = {
  jobPosting: {
    select: {
      id: true,
      source: true,
      company: true,
      title: true,
      location: true,
      workplaceType: true,
      seniority: true,
      url: true,
      postedAt: true,
      scores: {
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 1,
        select: { score: true, seniorityFit: true, promptVersion: true },
      },
    },
  },
  statusChanges: {
    // By the day it happened. Same day: the order they were recorded in.
    orderBy: [{ changedOn: 'asc' }, { id: 'asc' }],
    select: { status: true, changedOn: true },
  },
} satisfies Prisma.PipelineEntryInclude;

type EntryRow = Prisma.PipelineEntryGetPayload<{
  include: typeof ENTRY_INCLUDE;
}>;
type PostingRow = EntryRow['jobPosting'];
type ScoreRow = PostingRow['scores'][number];

// One pipeline entry as the API returns it.
export interface PipelineEntryView {
  status: string;
  notes: string | null;
  updatedAt: Date;
  posting: Omit<PostingRow, 'scores'>;
  latestScore: ScoreRow | null;
  // Oldest first. changedOn is a day, "2026-11-04".
  history: { status: string; changedOn: string }[];
}

function toView(entry: EntryRow): PipelineEntryView {
  const { scores, ...posting } = entry.jobPosting;
  return {
    status: entry.status,
    notes: entry.notes,
    updatedAt: entry.updatedAt,
    posting,
    latestScore: scores[0] ?? null,
    history: entry.statusChanges.map(({ status, changedOn }) => ({
      status,
      changedOn: fromDateColumn(changedOn),
    })),
  };
}

@Injectable()
export class PipelineService {
  constructor(private readonly prisma: PrismaService) {}

  // Only postings with an entry. Everything else is still "found".
  async list(query: ListPipelineQuery = {}): Promise<PipelineEntryView[]> {
    const entries = await this.prisma.pipelineEntry.findMany({
      // An undefined status means no filter.
      where: { status: query.status },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      include: ENTRY_INCLUDE,
    });
    return entries.map(toView);
  }

  // Sets the status, the notes, or both on one posting. The entry is created
  // the first time. Any status can follow any other, so a stage can be
  // skipped and a mistake undone.
  async update(
    postingId: number,
    input: UpdatePipelineInput,
  ): Promise<PipelineEntryView> {
    const posting = await this.prisma.jobPosting.findUnique({
      where: { id: postingId },
      select: { pipelineEntry: { select: { status: true } } },
    });
    if (!posting) throw new NotFoundException(`Posting ${postingId} not found`);

    const currentStatus = posting.pipelineEntry?.status ?? STARTING_STATUS;
    const status = input.status ?? currentStatus;
    // History gets a row only when the status really changes.
    const statusChange =
      status === currentStatus
        ? undefined
        : {
            create: {
              status,
              changedOn: toDateColumn(
                input.changedOn ?? todayIn(HOME_TIME_ZONE),
              ),
            },
          };

    // One upsert writes the entry and its history row together, or neither.
    const entry = await this.prisma.pipelineEntry.upsert({
      where: { jobPostingId: postingId },
      create: {
        jobPostingId: postingId,
        status,
        notes: input.notes ?? null,
        statusChanges: statusChange,
      },
      // Undefined notes: leave them as they are. Null: clear them.
      update: { status, notes: input.notes, statusChanges: statusChange },
      include: ENTRY_INCLUDE,
    });
    return toView(entry);
  }
}
