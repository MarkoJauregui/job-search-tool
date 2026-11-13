import type { Prisma } from '../generated/prisma/client.js';

// A posting the way a list shows it: no description (long, and a list doesn't
// need it), plus its newest score. GET /postings/scored and GET /pipeline both
// load this, so a posting looks the same in both answers.
export const POSTING_SUMMARY_SELECT = {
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
    // Newest first, whatever prompt version wrote it.
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 1,
    select: { score: true, seniorityFit: true, promptVersion: true },
  },
} satisfies Prisma.JobPostingSelect;

type PostingSummaryRow = Prisma.JobPostingGetPayload<{
  select: typeof POSTING_SUMMARY_SELECT;
}>;

export type PostingSummary = Omit<PostingSummaryRow, 'scores'>;
export type LatestScore = PostingSummaryRow['scores'][number];
