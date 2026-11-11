import type { AshbyBoard } from './ashby-boards.js';
import { mapAshbyJobs } from './ashby.mapper.js';
import type { AshbyJob } from './ashby.schema.js';

const board: AshbyBoard = { company: 'Supabase', slug: 'supabase' };

function job(overrides: Partial<AshbyJob> = {}): AshbyJob {
  return {
    id: 'job-1',
    title: 'Full-Stack Engineer',
    location: 'Remote, Global',
    secondaryLocations: [],
    workplaceType: 'Remote',
    jobUrl: 'https://jobs.ashbyhq.com/supabase/job-1',
    descriptionPlain: 'Build things with Postgres.',
    publishedAt: '2026-07-31T18:56:39.246+00:00',
    isListed: true,
    ...overrides,
  };
}

describe('mapAshbyJobs', () => {
  it('maps an Ashby job to a posting', () => {
    expect(mapAshbyJobs(board, [job()])).toEqual([
      {
        source: 'ashby',
        externalId: 'job-1',
        company: 'Supabase',
        title: 'Full-Stack Engineer',
        location: 'Remote, Global',
        locations: ['Remote, Global'],
        workplaceType: 'Remote',
        seniority: null,
        url: 'https://jobs.ashbyhq.com/supabase/job-1',
        description: 'Build things with Postgres.',
        postedAt: new Date('2026-07-31T18:56:39.246Z'),
      },
    ]);
  });

  it('stores missing optional fields as null', () => {
    const [posting] = mapAshbyJobs(board, [
      job({
        location: null,
        secondaryLocations: null,
        workplaceType: null,
        descriptionPlain: undefined,
        publishedAt: null,
      }),
    ]);

    expect(posting.location).toBeNull();
    expect(posting.locations).toEqual([]);
    expect(posting.workplaceType).toBeNull();
    expect(posting.description).toBeNull();
    expect(posting.postedAt).toBeNull();
  });

  it('treats blank text as missing', () => {
    const [posting] = mapAshbyJobs(board, [
      job({ location: '  ', workplaceType: '', descriptionPlain: '' }),
    ]);

    expect(posting.location).toBeNull();
    expect(posting.workplaceType).toBeNull();
    expect(posting.description).toBeNull();
  });

  // Real case: ElevenLabs lists a Chile role with Argentina only as a
  // secondary location, so filtering on `location` alone would miss it.
  it('lists the primary location first, then the secondary ones', () => {
    const [posting] = mapAshbyJobs(board, [
      job({
        location: 'Chile',
        secondaryLocations: [{ location: 'Argentina' }, { location: 'Brazil' }],
      }),
    ]);

    expect(posting.location).toBe('Chile');
    expect(posting.locations).toEqual(['Chile', 'Argentina', 'Brazil']);
  });

  it('drops blank and repeated locations', () => {
    const [posting] = mapAshbyJobs(board, [
      job({
        location: 'Poland',
        secondaryLocations: [
          { location: 'Poland' },
          { location: ' ' },
          { location: null },
          { location: 'Madrid ' },
        ],
      }),
    ]);

    expect(posting.locations).toEqual(['Poland', 'Madrid']);
  });

  it('keeps secondary locations when there is no primary one', () => {
    const [posting] = mapAshbyJobs(board, [
      job({ location: null, secondaryLocations: [{ location: 'Remote' }] }),
    ]);

    expect(posting.location).toBeNull();
    expect(posting.locations).toEqual(['Remote']);
  });

  it('skips jobs Ashby marks as unlisted', () => {
    const postings = mapAshbyJobs(board, [
      job({ id: 'listed' }),
      job({ id: 'hidden', isListed: false }),
    ]);

    expect(postings.map((p) => p.externalId)).toEqual(['listed']);
  });

  it("keeps jobs that don't say whether they're listed", () => {
    const postings = mapAshbyJobs(board, [
      job({ id: 'no-flag', isListed: undefined }),
      job({ id: 'null-flag', isListed: null }),
    ]);

    expect(postings.map((p) => p.externalId)).toEqual(['no-flag', 'null-flag']);
  });
});
