import type { z } from 'zod';

// One line saying which job failed validation and why, for the ingest log.
// Shared by the fetchers, so a skipped job reads the same from any source.
export function describeSkippedJob(
  rawJob: unknown,
  index: number,
  error: z.ZodError,
): string {
  return `${jobLabel(rawJob, index)}: ${formatIssues(error)}`;
}

// The job's own id when it has one, otherwise its position in the response.
function jobLabel(rawJob: unknown, index: number): string {
  if (
    typeof rawJob === 'object' &&
    rawJob !== null &&
    'id' in rawJob &&
    typeof rawJob.id === 'string'
  ) {
    return `job ${rawJob.id}`;
  }
  return `job #${index}`;
}

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.map(String).join('.')}: ${issue.message}`)
    .join('; ');
}
