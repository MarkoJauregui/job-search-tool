import { parseJobBoard } from './ashby.schema.js';

// Shaped like a real response from api.ashbyhq.com/posting-api/job-board/<slug>
const realisticJob = {
  id: '3b5d54ca-741b-45ac-bd3f-31605a0d3541',
  title: 'AI Platform Engineer',
  department: 'Business Operations',
  team: 'Business Operations',
  employmentType: 'FullTime',
  location: 'Remote, Global',
  secondaryLocations: [],
  publishedAt: '2026-07-31T18:56:39.246+00:00',
  isListed: true,
  // The docs say booleans, but the live API sends null for these.
  isRemote: null,
  workplaceType: null,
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
    const jobs = parseJobBoard({ apiVersion: '1', jobs: [realisticJob] });

    expect(jobs).toHaveLength(1);
    expect(jobs[0].id).toBe(realisticJob.id);
  });

  it('rejects a job without an id, since dedupe depends on it', () => {
    const { id: _id, ...jobWithoutId } = realisticJob;

    expect(() => parseJobBoard({ jobs: [jobWithoutId] })).toThrow();
  });

  it('rejects a body that is not a job board', () => {
    expect(() => parseJobBoard({ error: 'Not found' })).toThrow();
  });
});
