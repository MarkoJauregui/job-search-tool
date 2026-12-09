import { z } from 'zod';

// Written for the page: what happened, and what to do.
export type Problem = { ok: false; problem: string };

export type ApiCall =
  | { ok: true; response: Response }
  // timedOut: a write may or may not have happened.
  | (Problem & { timedOut?: true });

export function failed(problem: string): Problem {
  return { ok: false, problem };
}

// Without a limit, Node's fetch waits 5 minutes for a stuck API.
const API_TIMEOUT_MS = 5_000;

// Server only: API_URL has no NEXT_PUBLIC_ prefix, so Next never sends it to
// the browser. Reading the status and body is up to the caller.
export async function callApi(
  path: string,
  init: RequestInit = {},
): Promise<ApiCall> {
  // Not httpUrl: that one wants a domain name, and this is 127.0.0.1.
  const apiUrl = z.url({ protocol: /^https?$/ }).safeParse(process.env.API_URL);
  if (!apiUrl.success) {
    return failed(
      'API_URL is missing or is not a web address. Copy apps/web/.env.example to apps/web/.env, then restart "pnpm dev:web".',
    );
  }

  try {
    const response = await fetch(`${apiUrl.data.replace(/\/+$/, '')}${path}`, {
      ...init,
      // Scores and statuses change between page loads.
      cache: 'no-store',
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    return { ok: true, response };
  } catch (error) {
    // What fetch throws when AbortSignal.timeout runs out.
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return {
        ...failed(
          `The API at ${apiUrl.data} didn't answer within ${API_TIMEOUT_MS / 1000} seconds. Its terminal shows why.`,
        ),
        timedOut: true,
      };
    }
    return failed(
      `Can't reach the API at ${apiUrl.data}. Start it with "pnpm dev", then try again.`,
    );
  }
}
