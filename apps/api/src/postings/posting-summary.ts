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

// A posting the way its own page shows it: the summary, plus the description
// and what Claude wrote about the score. GET /postings/scored/:id loads this.
export const POSTING_DETAIL_SELECT = {
  ...POSTING_SUMMARY_SELECT,
  description: true,
  scores: {
    ...POSTING_SUMMARY_SELECT.scores,
    select: {
      ...POSTING_SUMMARY_SELECT.scores.select,
      reasons: true,
      // The skills the posting asks for that my profile doesn't have.
      gaps: true,
    },
  },
} satisfies Prisma.JobPostingSelect;

type PostingDetailRow = Prisma.JobPostingGetPayload<{
  select: typeof POSTING_DETAIL_SELECT;
}>;

export type PostingDetail = Omit<PostingDetailRow, 'scores'>;
export type LatestScoreDetail = PostingDetailRow['scores'][number];
