import { mapGetOnBoardJobs } from './getonboard.mapper.js';
import type { GetOnBoardJob } from './getonboard.schema.js';

type Attributes = GetOnBoardJob['attributes'];

function names(...list: string[]) {
  return { data: list.map((name) => ({ attributes: { name } })) };
}

function cities(...list: [name: string, country: string][]) {
  return {
    data: list.map(([name, country]) => ({ attributes: { name, country } })),
  };
}

// A remote job open to Argentina and Chile.
function job(overrides: Partial<Attributes> = {}, id = 'job-1'): GetOnBoardJob {
  return {
    id,
    attributes: {
      title: 'Full-Stack Developer',
      projects: '<div>Acme builds payments.</div>',
      functions_headline: 'Funciones del cargo',
      functions: '<p>Build APIs.</p>',
      description_headline: 'Requisitos',
      description: '<ul><li>Node.js</li><li>PostgreSQL</li></ul>',
      desirable_headline: '',
      desirable: '',
      benefits_headline: 'Beneficios',
      benefits: '',
      remote: true,
      remote_modality: 'remote_local',
      countries: ['Remote'],
      min_salary: 2000,
      max_salary: 2500,
      published_at: 1794401229,
      company: { data: { attributes: { name: 'Acme' } } },
      seniority: {
        data: {
          attributes: { name: 'Semi Senior', locale_key: 'semi_senior' },
        },
      },
      location_cities: cities(),
      location_tenants: names('Argentina', 'Chile'),
      location_regions: names(),
      ...overrides,
    },
    links: { public_url: `https://www.getonbrd.com/jobs/${id}` },
  };
}

function hybridIn(city: string, country: string): Partial<Attributes> {
  return {
    remote: false,
    remote_modality: 'hybrid',
    countries: [country],
    location_cities: cities([city, country]),
    location_tenants: names(),
  };
}

describe('mapGetOnBoardJobs', () => {
  it('maps a Get on Board job to a posting', () => {
    expect(mapGetOnBoardJobs([job()])).toEqual([
      {
        source: 'getonboard',
        externalId: 'job-1',
        company: 'Acme',
        title: 'Full-Stack Developer',
        location: 'Remote (Argentina, Chile)',
        locations: ['Argentina', 'Chile'],
        workplaceType: 'Remote',
        seniority: 'semi_senior',
        url: 'https://www.getonbrd.com/jobs/job-1',
        description: [
          'Seniority: Semi Senior',
          'Salary: 2000-2500 USD/month',
          '',
          'Acme builds payments.',
          '',
          'Funciones del cargo',
          'Build APIs.',
          '',
          'Requisitos',
          '- Node.js',
          '- PostgreSQL',
        ].join('\n'),
        postedAt: new Date('2026-11-11T12:47:09.000Z'),
      },
    ]);
  });

  describe('which jobs are kept', () => {
    it('keeps remote jobs and jobs based in Argentina, drops the rest', () => {
      const postings = mapGetOnBoardJobs([
        job({}, 'remote'),
        job(hybridIn('Buenos Aires', 'Argentina'), 'hybrid-argentina'),
        job(hybridIn('Santiago', 'Chile'), 'hybrid-chile'),
        job(
          { ...hybridIn('Santiago', 'Chile'), remote_modality: 'no_remote' },
          'on-site-chile',
        ),
      ]);

      expect(postings.map((p) => p.externalId)).toEqual([
        'remote',
        'hybrid-argentina',
      ]);
    });

    it('keeps a job based in several countries when one is Argentina', () => {
      const postings = mapGetOnBoardJobs([
        job({
          ...hybridIn('Santiago', 'Chile'),
          countries: ['Chile', 'Argentina'],
        }),
      ]);

      expect(postings).toHaveLength(1);
    });

    // Not open to Argentina, but the location pre-filter makes that call. The
    // fetcher only has to store where the job is open.
    it('keeps a remote job limited to another country, with that country as its location', () => {
      const [posting] = mapGetOnBoardJobs([
        job({ location_tenants: names('Chile') }),
      ]);

      expect(posting.locations).toEqual(['Chile']);
      expect(posting.workplaceType).toBe('Remote');
    });
  });

  describe('locations', () => {
    it('is a bare "Remote" when a remote job has no country limits', () => {
      const [posting] = mapGetOnBoardJobs([
        job({
          remote_modality: 'fully_remote',
          location_tenants: names(),
          location_regions: names(),
        }),
      ]);

      expect(posting.location).toBe('Remote');
      expect(posting.locations).toEqual(['Remote']);
      expect(posting.workplaceType).toBe('Remote');
    });

    // Real case: jobs open to "South America" that don't list Argentina.
    it('lists the countries first, then the regions', () => {
      const [posting] = mapGetOnBoardJobs([
        job({
          location_tenants: names('Mexico'),
          location_regions: names('Central America', 'South America'),
        }),
      ]);

      expect(posting.locations).toEqual([
        'Mexico',
        'Central America',
        'South America',
      ]);
      expect(posting.location).toBe(
        'Remote (Mexico, Central America, South America)',
      );
    });

    it('uses "City, Country" for a job with an office', () => {
      const [posting] = mapGetOnBoardJobs([
        job(hybridIn('Buenos Aires', 'Argentina')),
      ]);

      expect(posting.location).toBe('Buenos Aires, Argentina');
      expect(posting.locations).toEqual(['Buenos Aires, Argentina']);
      expect(posting.workplaceType).toBe('Hybrid');
    });

    it('adds countries that have no city listed', () => {
      const [posting] = mapGetOnBoardJobs([
        job({
          ...hybridIn('Santiago', 'Chile'),
          countries: ['Chile', 'Argentina'],
        }),
      ]);

      expect(posting.locations).toEqual(['Santiago, Chile', 'Argentina']);
    });

    it('drops blank and repeated names', () => {
      const [posting] = mapGetOnBoardJobs([
        job({
          location_tenants: names('Argentina', ' Argentina ', 'Peru'),
          location_regions: undefined,
        }),
      ]);

      expect(posting.locations).toEqual(['Argentina', 'Peru']);
    });
  });

  describe('workplace type', () => {
    it.each([
      ['fully_remote', true, 'Remote'],
      ['remote_local', true, 'Remote'],
      ['hybrid', false, 'Hybrid'],
      ['no_remote', false, 'OnSite'],
    ])('stores %s the way Ashby does', (modality, remote, expected) => {
      const [posting] = mapGetOnBoardJobs([
        job({
          ...hybridIn('Buenos Aires', 'Argentina'),
          remote,
          remote_modality: modality,
        }),
      ]);

      expect(posting.workplaceType).toBe(expected);
    });

    it('falls back on the remote flag for a value it does not know', () => {
      const [remote, office] = mapGetOnBoardJobs([
        job({ remote_modality: 'async_first' }, 'remote'),
        job(
          { ...hybridIn('Buenos Aires', 'Argentina'), remote_modality: null },
          'office',
        ),
      ]);

      expect(remote.workplaceType).toBe('Remote');
      expect(office.workplaceType).toBeNull();
    });
  });

  describe('description', () => {
    it('leaves out empty sections and missing headings', () => {
      const [posting] = mapGetOnBoardJobs([
        job({
          seniority: { data: null },
          min_salary: null,
          max_salary: null,
          projects: '',
          functions_headline: null,
          functions: '<p>Build APIs.</p>',
          description: '<div><br></div>',
          desirable_headline: 'Deseable',
          desirable: '<p>Rust</p>',
          benefits_headline: 'Beneficios',
          benefits: '<p>Health plan</p>',
        }),
      ]);

      expect(posting.description).toBe(
        'Build APIs.\n\nDeseable\nRust\n\nBeneficios\nHealth plan',
      );
    });

    it('shows a single number when the salary range is one value', () => {
      const [posting] = mapGetOnBoardJobs([
        job({ min_salary: 3000, max_salary: 3000 }),
      ]);

      expect(posting.description).toContain('Salary: 3000 USD/month');
    });

    it('leaves the salary out when only one end is known', () => {
      const [posting] = mapGetOnBoardJobs([
        job({ min_salary: 3000, max_salary: null }),
      ]);

      expect(posting.description).not.toContain('Salary');
      expect(posting.description).toContain('Seniority: Semi Senior');
    });

    it('is null when the job has no text at all', () => {
      const [posting] = mapGetOnBoardJobs([
        job({
          seniority: null,
          min_salary: null,
          max_salary: null,
          projects: null,
          functions: null,
          description: null,
          desirable: null,
          benefits: null,
        }),
      ]);

      expect(posting.description).toBeNull();
    });
  });

  it('stores a missing seniority as null', () => {
    const [none, empty] = mapGetOnBoardJobs([
      job({ seniority: null }, 'none'),
      job({ seniority: { data: null } }, 'empty'),
    ]);

    expect(none.seniority).toBeNull();
    expect(empty.seniority).toBeNull();
  });

  it('stores a missing publish date as null', () => {
    const [posting] = mapGetOnBoardJobs([job({ published_at: null })]);

    expect(posting.postedAt).toBeNull();
  });
});
