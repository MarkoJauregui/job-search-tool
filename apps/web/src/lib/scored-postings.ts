import { z } from 'zod';

// The same two lists the API checks against (score-output.ts and
// pipeline-status.ts in apps/api). A value added there has to be added here
// too, or this page refuses the API's answer.
export const SENIORITY_FITS = [
  'good',
  'stretch',
  'too_senior',
  'too_junior',
  'unclear',
] as const;
export const PIPELINE_STATUSES = [
  'found',
  'shortlisted',
  'applied',
  'interview',
  'offer',
  'rejected',
] as const;

export type SeniorityFit = (typeof SENIORITY_FITS)[number];
export type PipelineStatus = (typeof PIPELINE_STATUSES)[number];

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
  | { ok: true; postings: ScoredPosting[] }
  // Written for the page: what went wrong, and what to do about it.
  | { ok: false; problem: string };

function failed(problem: string): ScoredPostingsResult {
  return { ok: false, problem };
}

// Enough to see what's wrong, without one line per row when every row has
// the same problem.
const MAX_ISSUES_SHOWN = 3;

// How long to wait for the API. Without a limit, Node's fetch waits 5 minutes
// for an API that took the request but never answers, and the tab just spins.
const API_TIMEOUT_MS = 5_000;

// Asks the API for the ranked list. Runs on the server only: API_URL has no
// NEXT_PUBLIC_ prefix, so Next never sends it to the browser, and the browser
// never talks to the API itself.
export async function loadScoredPostings(): Promise<ScoredPostingsResult> {
  // Not httpUrl: that one wants a domain name, and this is 127.0.0.1.
  const apiUrl = z.url({ protocol: /^https?$/ }).safeParse(process.env.API_URL);
  if (!apiUrl.success) {
    return failed(
      'API_URL is missing or is not a web address. Copy apps/web/.env.example to apps/web/.env, then restart "pnpm dev:web".',
    );
  }

  let response: Response;
  try {
    response = await fetch(
      `${apiUrl.data.replace(/\/+$/, '')}/postings/scored`,
      {
        // Never an answer Next saved earlier: scores and statuses change
        // between page loads.
        cache: 'no-store',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      },
    );
  } catch (error) {
    // What fetch throws when the signal above runs out.
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return failed(
        `The API at ${apiUrl.data} didn't answer within ${API_TIMEOUT_MS / 1000} seconds. Its terminal shows why.`,
      );
    }
    return failed(
      `Can't reach the API at ${apiUrl.data}. Start it with "pnpm dev", then reload this page.`,
    );
  }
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
