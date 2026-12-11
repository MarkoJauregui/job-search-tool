import { z } from 'zod';
import { describeSkippedJob } from '../skipped-job.js';

// Only the fields we use. Zod drops the rest (logo, categories, timezones...).
const himalayasJobSchema = z.object({
  // The job's Himalayas URL. Stable, so it's the dedupe key.
  guid: z.string().min(1),
  title: z.string().min(1),
  companyName: z.string().min(1),
  // httpUrl, not url: url() also accepts javascript: links, and this ends up
  // as a link in the UI.
  applicationLink: z.httpUrl(),
  // HTML.
  description: z.string().nullish(),
  // Countries the candidate must be in. Empty means anywhere.
  locationRestrictions: z.array(z.string()).nullish(),
  // Like ["Entry-level", "Mid-level"].
  seniority: z.array(z.string()).nullish(),
  minSalary: z.number().nullish(),
  maxSalary: z.number().nullish(),
  // annual, monthly, fortnightly, weekly or hourly. A plain string, so a new
  // value doesn't drop the job.
  salaryPeriod: z.string().nullish(),
  currency: z.string().nullish(),
  // Unix time, in seconds. pubDate is when the job was last updated.
  pubDate: z.number().int().nullish(),
  expiryDate: z.number().int().nullish(),
});

// Strict envelope: no `jobs` list means the API changed. Lenient per job, so
// one odd job doesn't sink the rest of the page.
const searchPageSchema = z.object({ jobs: z.array(z.unknown()) });

export type HimalayasJob = z.infer<typeof himalayasJobSchema>;

export interface ParsedSearchPage {
  jobs: HimalayasJob[];
  // One line per job that failed validation and was left out.
  skipped: string[];
  // How many jobs the page had before validation.
  received: number;
}

// Throws a ZodError when the body isn't a page of jobs at all.
export function parseSearchPage(body: unknown): ParsedSearchPage {
  const { jobs: rawJobs } = searchPageSchema.parse(body);

  const jobs: HimalayasJob[] = [];
  const skipped: string[] = [];
  rawJobs.forEach((rawJob, index) => {
    const result = himalayasJobSchema.safeParse(rawJob);
    if (result.success) {
      jobs.push(result.data);
    } else {
      skipped.push(describeSkippedJob(rawJob, index, result.error));
    }
  });

  return { jobs, skipped, received: rawJobs.length };
}
