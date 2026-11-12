import type { z } from 'zod';

// One readable line per problem zod found: "manual.0.url: Invalid URL".
// A problem with the whole value has no path, so it's just the message.
export function issueLines(error: z.ZodError): string[] {
  return error.issues.map((issue) =>
    issue.path.length > 0
      ? `${issue.path.join('.')}: ${issue.message}`
      : issue.message,
  );
}
