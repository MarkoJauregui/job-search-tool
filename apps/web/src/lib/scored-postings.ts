import { z } from 'zod';
import { callApi, failed, type Problem } from './api';
import { PIPELINE_STATUSES, SENIORITY_FITS } from './api-values';

// One row of GET /postings/scored. Only the fields the page shows are listed.
// zod drops the rest.
const scoredPostingSchema = z.object({
  posting: z.object({
    id: z.number(),
    company: z.string(),
    title: z.string(),
    location: z.string().nullable(),
    workplaceType: z.string().nullable(),
    // httpUrl, not string: it becomes a link, so it must be a web address.
    url: z.httpUrl(),
  }),
  latestScore: z.object({
    score: z.int().min(0).max(100),
    seniorityFit: z.enum(SENIORITY_FITS),
  }),
  status: z.enum(PIPELINE_STATUSES),
});

export type ScoredPosting = z.infer<typeof scoredPostingSchema>;

export type ScoredPostingsResult =
  { ok: true; postings: ScoredPosting[] } | Problem;

// Enough to see what's wrong, without one line per row when every row has
// the same problem.
const MAX_ISSUES_SHOWN = 3;

// Asks the API for the ranked list.
export async function loadScoredPostings(): Promise<ScoredPostingsResult> {
  const call = await callApi('/postings/scored');
  if (!call.ok) return call;
  const { response } = call;
  if (!response.ok) {
    return failed(
      `The API answered ${response.status} for /postings/scored. Its terminal shows why.`,
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return failed('The API sent something that is not JSON.');
  }

  const rows = z.array(scoredPostingSchema).safeParse(body);
  if (!rows.success) {
    const issues = rows.error.issues
      .slice(0, MAX_ISSUES_SHOWN)
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    return failed(
      `The API's answer is not what this page expects. ${issues.join('. ')}.`,
    );
  }
  return { ok: true, postings: rows.data };
}
