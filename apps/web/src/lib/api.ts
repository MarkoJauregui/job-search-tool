import { z } from 'zod';

// What went wrong, written for the page: what happened, and what to do.
export type Problem = { ok: false; problem: string };

export type ApiCall =
  | { ok: true; response: Response }
  // timedOut: the API got the request and didn't answer in time. A read just
  // has no data, but a write may or may not have happened.
  | (Problem & { timedOut?: true });

export function failed(problem: string): Problem {
  return { ok: false, problem };
}

// How long to wait for the API. Without a limit, Node's fetch waits 5 minutes
// for an API that took the request but never answers, and the tab just spins.
const API_TIMEOUT_MS = 5_000;

// Sends one request to the Nest API. Runs on the server only: API_URL has no
// NEXT_PUBLIC_ prefix, so Next never sends it to the browser, and the browser
// never talks to the API itself.
//
// It covers what can go wrong before the API answers: a bad API_URL, an API
// that's down, and one that's stuck. Reading the status and the body is up to
// the caller.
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
      // Never an answer Next saved earlier: scores and statuses change
      // between page loads.
      cache: 'no-store',
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    return { ok: true, response };
  } catch (error) {
    // What fetch throws when the signal above runs out.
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
