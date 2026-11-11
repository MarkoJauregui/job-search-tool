import { parseJobsPage } from './getonboard.schema.js';

// Shaped like a real item from
// www.getonbrd.com/api/v0/categories/programming/jobs with the company,
// seniority and location relations expanded.
const realisticJob = {
  id: 'full-stack-developer-acme-remote',
  type: 'job',
  attributes: {
    title: 'Full-Stack Developer',
    description_headline: 'Requisitos',
    description: '<ul><li>Node.js</li></ul>',
    projects: '<div>About Acme</div>',
    functions_headline: 'Funciones del cargo',
    functions: '<p>Build things.</p>',
    benefits_headline: 'Beneficios',
    benefits: '',
    desirable_headline: '',
    desirable: '',
    remote: true,
    remote_modality: 'remote_local',
    remote_zone: null,
    countries: ['Remote'],
    lang: 'lang_not_specified',
    category_name: 'Programming',
    perks: [],
    min_salary: 2000,
    max_salary: 2500,
    published_at: 1794401229,
    response_time_in_days: { min: null, max: null },
    applications_count: 57,
    location_regions: {
      data: [
        {
          id: 'south_america',
          type: 'region',
          attributes: { name: 'South America' },
        },
      ],
    },
    location_tenants: {
      data: [
        { id: 'argentina', type: 'country', attributes: { name: 'Argentina' } },
      ],
    },
    location_cities: { data: [] },
    modality: {
      data: {
        id: '1',
        type: 'modality',
        attributes: { name: 'Full time', locale_key: 'full_time' },
      },
    },
    seniority: {
      data: {
        id: '3',
        type: 'seniority',
        attributes: { name: 'Semi Senior', locale_key: 'semi_senior' },
      },
    },
    company: {
      data: {
        id: 'acme',
        type: 'company',
        attributes: {
          name: 'Acme',
          web: 'https://acme.example',
          country: 'CL',
        },
      },
    },
  },
  links: {
    public_url:
      'https://www.getonbrd.com/jobs/full-stack-developer-acme-remote',
  },
};

function page(data: unknown[], totalPages = 1) {
  return { data, meta: { page: 1, per_page: 120, total_pages: totalPages } };
}

describe('parseJobsPage', () => {
  it('accepts a real response, including fields we ignore', () => {
    const result = parseJobsPage(page([realisticJob], 3));

    expect(result.skipped).toEqual([]);
    expect(result.received).toBe(1);
    expect(result.totalPages).toBe(3);
    expect(result.jobs).toHaveLength(1);
    const { attributes } = result.jobs[0];
    expect(result.jobs[0].id).toBe(realisticJob.id);
    expect(attributes.company.data.attributes.name).toBe('Acme');
    expect(attributes.seniority?.data?.attributes).toEqual({
      name: 'Semi Senior',
      locale_key: 'semi_senior',
    });
    expect(attributes.location_tenants?.data).toEqual([
      { attributes: { name: 'Argentina' } },
    ]);
  });

  it('accepts a page with no jobs', () => {
    expect(parseJobsPage(page([], 0))).toEqual({
      jobs: [],
      skipped: [],
      received: 0,
      totalPages: 0,
    });
  });

  it('accepts a job with no seniority, salary or location details', () => {
    const { jobs, skipped } = parseJobsPage(
      page([
        {
          ...realisticJob,
          attributes: {
            ...realisticJob.attributes,
            seniority: { data: null },
            min_salary: null,
            max_salary: null,
            published_at: null,
            remote_modality: null,
            location_tenants: undefined,
            location_regions: undefined,
            location_cities: undefined,
          },
        },
      ]),
    );

    expect(skipped).toEqual([]);
    expect(jobs).toHaveLength(1);
  });

  it('skips a job without an id, since dedupe depends on it, and keeps the rest', () => {
    const { id: _id, ...jobWithoutId } = realisticJob;

    const { jobs, skipped, received } = parseJobsPage(
      page([jobWithoutId, realisticJob]),
    );

    expect(received).toBe(2);
    expect(jobs.map((job) => job.id)).toEqual([realisticJob.id]);
    expect(skipped).toEqual([
      'job #0: id: Invalid input: expected string, received undefined',
    ]);
  });

  // Without expand[]=company the API sends only { id, type }, and there would
  // be no company name to store.
  it('skips a job whose company was not expanded, naming the job', () => {
    const collapsed = {
      ...realisticJob,
      id: 'no-company',
      attributes: {
        ...realisticJob.attributes,
        company: { data: { id: 'acme', type: 'company' } },
      },
    };

    const { jobs, skipped } = parseJobsPage(page([collapsed, realisticJob]));

    expect(jobs.map((job) => job.id)).toEqual([realisticJob.id]);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]).toMatch(
      /^job no-company: attributes\.company\.data\.attributes: /,
    );
  });

  // The pre-filter drops senior jobs by this key. A job that has a level but
  // no key would slip through unnoticed, so it's skipped and logged instead.
  it('skips a job whose seniority has no key', () => {
    const noKey = {
      ...realisticJob,
      id: 'no-key',
      attributes: {
        ...realisticJob.attributes,
        seniority: { data: { attributes: { name: 'Senior' } } },
      },
    };

    const { jobs, skipped } = parseJobsPage(page([noKey, realisticJob]));

    expect(jobs.map((job) => job.id)).toEqual([realisticJob.id]);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]).toMatch(
      /^job no-key: attributes\.seniority\.data\.attributes\.locale_key: /,
    );
  });

  it('skips a job whose link is not http(s)', () => {
    const { jobs, skipped } = parseJobsPage(
      page([
        {
          ...realisticJob,
          id: 'bad-link',
          links: { public_url: 'javascript:alert(1)' },
        },
        realisticJob,
      ]),
    );

    expect(jobs.map((job) => job.id)).toEqual([realisticJob.id]);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]).toMatch(/^job bad-link: links\.public_url: /);
  });

  it('rejects a body that is not a page of jobs', () => {
    expect(() => parseJobsPage({ error: 'Not found' })).toThrow();
    // No meta means no page count, so pagination can't be trusted.
    expect(() => parseJobsPage({ data: [] })).toThrow();
  });
});
