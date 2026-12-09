import { z } from 'zod';
import { describeSkippedJob } from '../skipped-job.js';

// Only the fields we use. Zod drops the rest, so a field we ignore can change
// shape without breaking ingest.

// A related record with its details. The API sends only { id, type } unless
// the request asks for more with expand[]=..., and then there's no name.
const named = z.object({ attributes: z.object({ name: z.string().min(1) }) });
const namedList = z.object({ data: z.array(named) }).nullish();
// The pre-filter reads locale_key (no_experience ... expert); the name isn't
// always translated. A level without a key fails the job so it gets logged.
const seniorityLevel = z.object({
  attributes: z.object({
    name: z.string().min(1),
    locale_key: z.string().min(1),
  }),
});
const html = z.string().nullish();

const getOnBoardJobSchema = z.object({
  // A slug like "full-stack-developer-acme-remote".
  id: z.string().min(1),
  attributes: z.object({
    title: z.string().min(1),
    // The posting text comes in sections: HTML, each with its own heading.
    projects: html,
    functions_headline: html,
    functions: html,
    description_headline: html,
    description: html,
    desirable_headline: html,
    desirable: html,
    benefits_headline: html,
    benefits: html,
    remote: z.boolean(),
    // fully_remote, remote_local, hybrid or no_remote. A plain string, not an
    // enum: a new value from Get on Board shouldn't drop the job.
    remote_modality: z.string().nullish(),
    // Where the job is based. Remote jobs just say "Remote" here. The
    // countries they're open to are in location_tenants and location_regions.
    countries: z.array(z.string()).nullish(),
    // Gross USD per month, when the company shares it.
    min_salary: z.number().nullish(),
    max_salary: z.number().nullish(),
    // Unix time, in seconds.
    published_at: z.number().int().nullish(),
    company: z.object({ data: named }),
    seniority: z.object({ data: seniorityLevel.nullish() }).nullish(),
    location_cities: z
      .object({
        data: z.array(
          z.object({
            attributes: z.object({
              name: z.string().min(1),
              country: z.string().nullish(),
            }),
          }),
        ),
      })
      .nullish(),
    location_tenants: namedList,
    location_regions: namedList,
  }),
  // httpUrl, not url: url() also accepts javascript: and data: links, and this
  // ends up as a link in the UI.
  links: z.object({ public_url: z.httpUrl() }),
});

// Strict envelope: a missing `data` or page count means the API changed.
// Lenient per job, so one odd job doesn't sink the rest of the page.
const jobsPageSchema = z.object({
  data: z.array(z.unknown()),
  meta: z.object({ total_pages: z.number().int().min(0) }),
});

export type GetOnBoardJob = z.infer<typeof getOnBoardJobSchema>;

export interface ParsedJobsPage {
  jobs: GetOnBoardJob[];
  // One line per job that failed validation and was left out.
  skipped: string[];
  // How many jobs the page had before validation.
  received: number;
  totalPages: number;
}

export function parseJobsPage(body: unknown): ParsedJobsPage {
  const { data, meta } = jobsPageSchema.parse(body);

  const jobs: GetOnBoardJob[] = [];
  const skipped: string[] = [];
  data.forEach((rawJob, index) => {
    const result = getOnBoardJobSchema.safeParse(rawJob);
    if (result.success) {
      jobs.push(result.data);
    } else {
      skipped.push(describeSkippedJob(rawJob, index, result.error));
    }
  });

  return {
    jobs,
    skipped,
    received: data.length,
    totalPages: meta.total_pages,
  };
}
