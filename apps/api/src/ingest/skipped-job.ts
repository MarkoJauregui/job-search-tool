import type { z } from 'zod';

export function describeSkippedJob(
  rawJob: unknown,
  index: number,
  error: z.ZodError,
): string {
  return `${jobLabel(rawJob, index)}: ${formatIssues(error)}`;
}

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
