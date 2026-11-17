import { cache } from 'react';
import { z } from 'zod';
import { callApi, failed, type Problem } from './api';
import { PIPELINE_STATUSES, SENIORITY_FITS } from './api-values';

// One row of GET /postings/scored. Only the fields the list shows are listed.
// zod drops the rest.
const scoredPostingSchema = z.object({
  posting: z.object({
    id: z.number(),
    company: z.string(),
    title: z.string(),
    location: z.string().nullable(),
    workplaceType: z.string().nullable(),
  }),
  latestScore: z.object({
    score: z.int().min(0).max(100),
    seniorityFit: z.enum(SENIORITY_FITS),
  }),
  status: z.enum(PIPELINE_STATUSES),
});

// What GET /postings/scored/:id sends: a row, plus what only the posting's
// own page shows.
const scoredPostingDetailSchema = scoredPostingSchema.extend({
  posting: scoredPostingSchema.shape.posting.extend({
    source: z.string(),
    seniority: z.string().nullable(),
    // httpUrl, not string: it becomes a link, so it must be a web address.
    url: z.httpUrl(),
    // Plain text. The API strips the HTML when it saves a posting.
    description: z.string().nullable(),
  }),
  latestScore: scoredPostingSchema.shape.latestScore.extend({
    reasons: z.array(z.string()),
    // The skills the posting asks for that my profile doesn't have.
    gaps: z.array(z.string()),
  }),
});

export type ScoredPosting = z.infer<typeof scoredPostingSchema>;
export type ScoredPostingDetail = z.infer<typeof scoredPostingDetailSchema>;

export type ScoredPostingsResult =
  { ok: true; postings: ScoredPosting[] } | Problem;

// scored is null when the API has no scored posting with that id. That
// isn't a problem to report: the page answers "not found".
export type ScoredPostingResult =
  { ok: true; scored: ScoredPostingDetail | null } | Problem;

// Enough to see what's wrong, without one line per row when every row has
// the same problem.
const MAX_ISSUES_SHOWN = 3;

// Asks the API for the ranked list.
export async function loadScoredPostings(): Promise<ScoredPostingsResult> {
  const path = '/postings/scored';
  const call = await callApi(path);
  if (!call.ok) return call;
  if (!call.response.ok) return errorStatus(call.response, path);

  const rows = await readBody(call.response, z.array(scoredPostingSchema));
  return rows.ok ? { ok: true, postings: rows.data } : rows;
}

// Asks the API for one scored posting, with its description and Claude's
// reasons. Wrapped in cache() because the page and its tab title both ask
// for the same posting: inside one page load, the second one gets the first
// one's answer instead of calling the API again.
export const loadScoredPosting = cache(
  async (postingId: number): Promise<ScoredPostingResult> => {
    const path = `/postings/scored/${postingId}`;
    const call = await callApi(path);
    if (!call.ok) return call;
    if (call.response.status === 404) return { ok: true, scored: null };
    if (!call.response.ok) return errorStatus(call.response, path);

    const scored = await readBody(call.response, scoredPostingDetailSchema);
    return scored.ok ? { ok: true, scored: scored.data } : scored;
  },
);

// Postgres INTEGER tops out here, and the API refuses a bigger id.
const MAX_POSTING_ID = 2_147_483_647;

// Reads a posting id from the address (/postings/408). Anyone can type
// anything there, so text that isn't a whole number from 1 up is "no id".
// Digits only: Number() alone would also take "", " 408", "4e2" and "0x198".
export function parsePostingId(text: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(text)) return null;
  const postingId = Number(text);
  return postingId <= MAX_POSTING_ID ? postingId : null;
}

function errorStatus(response: Response, path: string): Problem {
  return failed(
    `The API answered ${response.status} for ${path}. Its terminal shows why.`,
  );
}

// Reads the API's answer and checks it's shaped the way the page expects.
async function readBody<T>(
  response: Response,
  schema: z.ZodType<T>,
): Promise<{ ok: true; data: T } | Problem> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return failed('The API sent something that is not JSON.');
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, MAX_ISSUES_SHOWN)
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    return failed(
      `The API's answer is not what this page expects. ${issues.join('. ')}.`,
    );
  }
  return { ok: true, data: parsed.data };
}
