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
        url: job.jobUrl,
        // Plain text, not HTML: fewer tokens for Claude and nothing to sanitize.
        description: textOrNull(job.descriptionPlain),
        postedAt: job.publishedAt ? new Date(job.publishedAt) : null,
      }))
  );
}

function textOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
