import { parseJobBoard } from './ashby.schema.js';

// Shaped like a real response from api.ashbyhq.com/posting-api/job-board/<slug>
const realisticJob = {
  id: '3b5d54ca-741b-45ac-bd3f-31605a0d3541',
  title: 'AI Platform Engineer',
  department: 'Business Operations',
  team: 'Business Operations',
  employmentType: 'FullTime',
  location: 'Remote, Global',
  secondaryLocations: [
    {
      location: 'Argentina',
      address: { postalAddress: { addressCountry: 'Argentina' } },
    },
  ],
  publishedAt: '2026-07-31T18:56:39.246+00:00',
  isListed: true,
  // The docs say booleans, but the live API sends null for these.
  isRemote: null,
  workplaceType: 'Remote',
  address: null,
  jobUrl:
    'https://jobs.ashbyhq.com/supabase/3b5d54ca-741b-45ac-bd3f-31605a0d3541',
  applyUrl:
    'https://jobs.ashbyhq.com/supabase/3b5d54ca-741b-45ac-bd3f-31605a0d3541/application',
  descriptionHtml: '<p>About the role</p>',
  descriptionPlain: 'About the role',
};

describe('parseJobBoard', () => {
  it('accepts a real response, including nulls in fields we ignore', () => {
    const { jobs, skipped } = parseJobBoard({
      apiVersion: '1',
      jobs: [realisticJob],
    });

    expect(skipped).toEqual([]);
    expect(jobs).toHaveLength(1);
    expect(jobs[0].id).toBe(realisticJob.id);
    expect(jobs[0].secondaryLocations).toEqual([{ location: 'Argentina' }]);
    expect(jobs[0].workplaceType).toBe('Remote');
  });

  it('accepts a board with no jobs', () => {
    expect(parseJobBoard({ jobs: [] })).toEqual({ jobs: [], skipped: [] });
  });

  it('skips a job without an id, since dedupe depends on it, and keeps the rest', () => {
    const { id: _id, ...jobWithoutId } = realisticJob;

    const { jobs, skipped } = parseJobBoard({
      jobs: [jobWithoutId, realisticJob],
    });

    expect(jobs.map((job) => job.id)).toEqual([realisticJob.id]);
    expect(skipped).toEqual([
      'job #0: id: Invalid input: expected string, received undefined',
    ]);
  });

  it('skips a job whose link is not http(s), naming the job', () => {
    const { jobs, skipped } = parseJobBoard({
      jobs: [
        { ...realisticJob, id: 'bad-link', jobUrl: 'javascript:alert(1)' },
        realisticJob,
      ],
    });

    expect(jobs.map((job) => job.id)).toEqual([realisticJob.id]);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]).toMatch(/^job bad-link: jobUrl: /);
  });

  it('throws when every job fails, since that means the API changed', () => {
    const { title: _title, ...jobWithoutTitle } = realisticJob;

    expect(() => parseJobBoard({ jobs: [jobWithoutTitle] })).toThrow(
      /Every job failed validation, e\.g\. job 3b5d54ca.*: title: /,
    );
  });

  it('rejects a body that is not a job board', () => {
    expect(() => parseJobBoard({ error: 'Not found' })).toThrow();
  });
});
