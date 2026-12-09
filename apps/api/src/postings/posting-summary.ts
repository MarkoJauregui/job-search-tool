import type { Prisma } from '../generated/prisma/client.js';

// No description: it's long and lists don't need it. Shared by
// GET /postings/scored and GET /pipeline so a posting looks the same in both.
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
    // Any prompt version.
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

export const POSTING_DETAIL_SELECT = {
  ...POSTING_SUMMARY_SELECT,
  description: true,
  scores: {
    ...POSTING_SUMMARY_SELECT.scores,
    select: {
      ...POSTING_SUMMARY_SELECT.scores.select,
      reasons: true,
      gaps: true,
    },
  },
} satisfies Prisma.JobPostingSelect;

type PostingDetailRow = Prisma.JobPostingGetPayload<{
  select: typeof POSTING_DETAIL_SELECT;
}>;

export type PostingDetail = Omit<PostingDetailRow, 'scores'>;
export type LatestScoreDetail = PostingDetailRow['scores'][number];
