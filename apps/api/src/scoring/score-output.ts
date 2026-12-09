import { z } from 'zod';

// The descriptions go to Claude as instructions: editing them means bumping
// PROMPT_VERSION. parseScoreOutput re-checks replies because the SDK (1.6.0)
// sends min/max, lengths and enum values as hints, not rules.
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
