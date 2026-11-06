import { z } from 'zod';

// Only the fields we use. Zod drops the rest, so a field we ignore can change
// shape (the live API sends null where the docs promise booleans) without
// breaking ingest.
const ashbyJobSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  location: z.string().nullish(),
  // Many jobs list more countries here than in `location`.
  secondaryLocations: z
    .array(z.object({ location: z.string().nullish() }))
    .nullish(),
  // A plain string, not an enum: a new value from Ashby shouldn't drop the job.
  workplaceType: z.string().nullish(),
  // httpUrl, not url: url() also accepts javascript: and data: links, and this
  // ends up as a link in the UI.
  jobUrl: z.httpUrl(),
  descriptionPlain: z.string().nullish(),
  publishedAt: z.iso.datetime({ offset: true }).nullish(),
  isListed: z.boolean().nullish(),
});

// Strict about the envelope, lenient about each job (checked one by one
// below). A missing `jobs` array means the API changed, so that should fail
// loudly. One odd job shouldn't sink the rest of the board.
const jobBoardSchema = z.object({
  jobs: z.array(z.unknown()),
});

export type AshbyJob = z.infer<typeof ashbyJobSchema>;

export interface ParsedJobBoard {
  jobs: AshbyJob[];
  // One line per job that failed validation and was left out, so a skip
  // never goes unnoticed.
  skipped: string[];
}

// TypeScript types can't check what an outside API actually sends, so this
// validates at runtime.
export function parseJobBoard(body: unknown): ParsedJobBoard {
  const { jobs: rawJobs } = jobBoardSchema.parse(body);

  const jobs: AshbyJob[] = [];
  const skipped: string[] = [];
  rawJobs.forEach((rawJob, index) => {
    const result = ashbyJobSchema.safeParse(rawJob);
    if (result.success) {
      jobs.push(result.data);
    } else {
      skipped.push(`${jobLabel(rawJob, index)}: ${formatIssues(result.error)}`);
    }
  });

  // If every job fails, it's not a few odd jobs. Ashby probably changed a
  // field we rely on, so treat it like a broken board instead of reporting 0.
  if (rawJobs.length > 0 && jobs.length === 0) {
    throw new Error(`Every job failed validation, e.g. ${skipped[0]}`);
  }

  return { jobs, skipped };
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
