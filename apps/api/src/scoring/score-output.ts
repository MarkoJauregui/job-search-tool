import { z } from 'zod';

// What Claude must send back for each posting. The same schema does two jobs:
// - The SDK turns it into the JSON schema Claude is constrained to
//   (claude.client.ts). The descriptions below go to Claude as instructions,
//   so editing them means bumping PROMPT_VERSION.
// - parseScoreOutput checks the reply against it, because the API can't
//   enforce everything. The SDK (1.6.0) moves min/max, length limits and
//   even the seniorityFit values into descriptions, so they reach Claude as
//   hints, not rules. A refusal or a cut-off reply may not match at all.
export const scoreOutputSchema = z.strictObject({
  score: z
    .int()
    .min(0)
    .max(100)
    .describe('Overall fit for Marko applying now, 0 to 100.'),
  seniorityFit: z
    .enum(['good', 'stretch', 'too_senior', 'too_junior', 'unclear'])
    .describe(
      'good: junior or early mid-level scope. stretch: mid-level, reachable. ' +
        'too_senior or too_junior: clearly outside that range. ' +
        'unclear: the posting does not say enough.',
    ),
  reasons: z
    .array(z.string().min(1))
    .min(1)
    .max(5)
    .describe(
      'Short reasons for the score, most important first. Phrases, not paragraphs.',
    ),
  gaps: z
    .array(z.string().min(1))
    .describe(
      'Skills or experience the posting asks for that the profile lacks. ' +
        'Empty if none.',
    ),
  frameworks: z
    .array(z.string().min(1))
    .describe(
      'Every framework, library, language and database the posting names, ' +
        'as written in the posting. Include ones the profile already covers.',
    ),
});

export type ScoreOutput = z.infer<typeof scoreOutputSchema>;

export class ScoreOutputError extends Error {}

export function parseScoreOutput(text: string): ScoreOutput {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ScoreOutputError('Claude did not return valid JSON');
  }

  const result = scoreOutputSchema.safeParse(json);
  if (!result.success) {
    throw new ScoreOutputError(
      `Claude's output failed validation: ${formatIssues(result.error)}`,
    );
  }
  return result.data;
}

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.map(String).join('.') || '(root)';
      return `${path}: ${issue.message}`;
    })
    .join('; ');
}
