import { mapHimalayasJobs } from './himalayas.mapper.js';
import type { HimalayasJob } from './himalayas.schema.js';

const NOW = new Date('2026-12-10T12:00:00Z');
const NOW_SECONDS = NOW.getTime() / 1000;

// A remote job open to Argentina, expiring in February.
function job(overrides: Partial<HimalayasJob> = {}): HimalayasJob {
  return {
    guid: 'https://himalayas.app/companies/acme/jobs/backend-developer-123',
    title: 'Backend Developer',
    companyName: 'Acme',
    applicationLink:
      'https://himalayas.app/companies/acme/jobs/backend-developer-123?utm_source=api',
    description: '<p>Build APIs.</p>',
    locationRestrictions: ['Argentina'],
    seniority: ['Mid-level'],
    minSalary: 45,
    maxSalary: 80,
    salaryPeriod: 'hourly',
    currency: 'USD',
    pubDate: 1796256882,
    expiryDate: 1801440881,
    ...overrides,
  };
}

function mapOne(overrides: Partial<HimalayasJob>) {
  const [posting] = mapHimalayasJobs([job(overrides)], NOW);
  return posting;
}

describe('mapHimalayasJobs', () => {
  it('maps a Himalayas job to a posting', () => {
    expect(mapHimalayasJobs([job()], NOW)).toEqual([
      {
        source: 'himalayas',
        externalId:
          'https://himalayas.app/companies/acme/jobs/backend-developer-123',
        company: 'Acme',
        title: 'Backend Developer',
        location: 'Remote (Argentina)',
        locations: ['Argentina'],
        workplaceType: 'Remote',
        seniority: 'Mid-level',
        // Their terms: the apply link exactly as the API sends it.
        url: 'https://himalayas.app/companies/acme/jobs/backend-developer-123?utm_source=api',
        description: [
          'Seniority: Mid-level',
          'Salary: 45-80 USD/hour',
          '',
          'Build APIs.',
        ].join('\n'),
        postedAt: new Date(1796256882 * 1000),
        // Kept so a later fetch can remove it once it expires.
        expiresAt: new Date(1801440881 * 1000),
      },
    ]);
  });

  describe('expired jobs', () => {
    it('skips a job whose expiry date has passed, and keeps the rest', () => {
      const postings = mapHimalayasJobs(
        [
          job({ guid: 'expired', expiryDate: NOW_SECONDS - 60 }),
          job({ guid: 'expires-now', expiryDate: NOW_SECONDS }),
          job({ guid: 'open', expiryDate: NOW_SECONDS + 60 }),
          job({ guid: 'no-expiry', expiryDate: null }),
        ],
        NOW,
      );

      expect(postings.map((p) => p.externalId)).toEqual(['open', 'no-expiry']);
    });
  });

  describe('locations', () => {
    // The docs: an empty list means candidates can be anywhere.
    it('is a bare "Remote" when the job has no country limits', () => {
      const posting = mapOne({ locationRestrictions: [] });

      expect(posting.locations).toEqual(['Remote']);
      expect(posting.location).toBe('Remote');
    });

    it('treats a missing list like an empty one', () => {
      expect(mapOne({ locationRestrictions: null }).locations).toEqual([
        'Remote',
      ]);
    });

    it('names up to three countries', () => {
      const posting = mapOne({
        locationRestrictions: ['Argentina', 'Chile', 'Uruguay'],
      });

      expect(posting.location).toBe('Remote (Argentina, Chile, Uruguay)');
    });

    // Real jobs list up to ~100 countries. The full list stays in
    // `locations` for the pre-filter; `location` is what the dashboard shows.
    it('shortens a long list, naming Argentina first', () => {
      const posting = mapOne({
        locationRestrictions: ['Albania', 'Argentina', 'Brazil', 'Chile'],
      });

      expect(posting.locations).toEqual([
        'Albania',
        'Argentina',
        'Brazil',
        'Chile',
      ]);
      expect(posting.location).toBe('Remote (Argentina +3 more)');
    });

    it('names the first country of a long list without Argentina', () => {
      const posting = mapOne({
        locationRestrictions: ['Brazil', 'Chile', 'Mexico', 'Peru'],
      });

      expect(posting.location).toBe('Remote (Brazil +3 more)');
    });

    it('drops blank and repeated names', () => {
      const posting = mapOne({
        locationRestrictions: ['Argentina', ' Argentina ', '', 'Peru'],
      });

      expect(posting.locations).toEqual(['Argentina', 'Peru']);
    });
  });

  describe('seniority', () => {
    it('joins several levels into one value', () => {
      expect(
        mapOne({ seniority: ['Entry-level', 'Mid-level'] }).seniority,
      ).toBe('Entry-level, Mid-level');
    });

    it('is null when the job has no level', () => {
      expect(mapOne({ seniority: [] }).seniority).toBeNull();
      expect(mapOne({ seniority: null }).seniority).toBeNull();
    });
  });

  describe('description', () => {
    it.each([
      ['annual', 'year'],
      ['monthly', 'month'],
      ['fortnightly', 'fortnight'],
      ['weekly', 'week'],
      ['hourly', 'hour'],
    ])('names the %s salary period', (period, unit) => {
      const posting = mapOne({
        minSalary: 60000,
        maxSalary: 90000,
        salaryPeriod: period,
      });

      expect(posting.description).toContain(`Salary: 60000-90000 USD/${unit}`);
    });

    it('shows a single number when the salary range is one value', () => {
      expect(
        mapOne({ minSalary: 1200, maxSalary: 1200, salaryPeriod: 'monthly' })
          .description,
      ).toContain('Salary: 1200 USD/month');
    });

    it('leaves out a missing currency or an unknown period', () => {
      expect(mapOne({ currency: null }).description).toContain(
        'Salary: 45-80/hour',
      );
      expect(mapOne({ salaryPeriod: 'per-shift' }).description).toContain(
        'Salary: 45-80 USD\n',
      );
    });

    it('leaves the salary out when only one end is known', () => {
      const posting = mapOne({ minSalary: 45, maxSalary: null });

      expect(posting.description).not.toContain('Salary');
      expect(posting.description).toContain('Seniority: Mid-level');
    });

    // Level and salary alone aren't worth paying Claude for. A null
    // description makes the pre-filter drop the posting.
    it('is null when the job text is empty, even with a level and salary', () => {
      expect(mapOne({ description: '<p> </p>' }).description).toBeNull();
      expect(mapOne({ description: null }).description).toBeNull();
    });
  });

  it('stores a missing expiry date as null', () => {
    expect(mapOne({ expiryDate: null }).expiresAt).toBeNull();
  });

  it('stores a missing publish date as null', () => {
    expect(mapOne({ pubDate: null }).postedAt).toBeNull();
  });
});
