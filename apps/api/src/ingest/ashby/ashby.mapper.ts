import type { PostingInput } from '../../postings/postings.service.js';
import type { AshbyBoard } from './ashby-boards.js';
import type { AshbyJob } from './ashby.schema.js';

export const ASHBY_SOURCE = 'ashby';

export function mapAshbyJobs(
  board: AshbyBoard,
  jobs: AshbyJob[],
): PostingInput[] {
  return (
    jobs
      // Unlisted jobs are only meant to be reached by direct link.
      .filter((job) => job.isListed !== false)
      .map((job) => ({
        source: ASHBY_SOURCE,
        externalId: job.id,
        // The job board response doesn't include the company name.
        company: board.company,
        title: job.title,
        location: textOrNull(job.location),
        locations: allLocations(job),
        workplaceType: textOrNull(job.workplaceType),
        // Ashby has no field for it. The level is only in the title.
        seniority: null,
        url: job.jobUrl,
        // Plain text, not HTML: fewer tokens for Claude and nothing to sanitize.
        description: textOrNull(job.descriptionPlain),
        postedAt: job.publishedAt ? new Date(job.publishedAt) : null,
      }))
  );
}

// Primary first, then the secondary ones, without blanks or repeats (Ashby
// sometimes lists the same country twice).
function allLocations(job: AshbyJob): string[] {
  const names = [
    job.location,
    ...(job.secondaryLocations ?? []).map((secondary) => secondary.location),
  ]
    .map(textOrNull)
    .filter((name): name is string => name !== null);
  return [...new Set(names)];
}

function textOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
