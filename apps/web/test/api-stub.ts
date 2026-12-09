export const TEST_API_URL = 'http://127.0.0.1:3001';

// Typed loosely on purpose: tests also send values the page should refuse.
type ApiRow = {
  posting: Record<string, unknown>;
  latestScore: Record<string, unknown>;
  status: string;
};

export function apiRow(overrides: Partial<ApiRow> = {}): ApiRow {
  return {
    status: 'found',
    ...overrides,
    posting: {
      id: 2106,
      source: 'getonboard',
      company: 'Acme',
      title: 'Full-Stack Developer',
      location: 'Remote (Brazil, Argentina)',
      workplaceType: 'Remote',
      seniority: 'semi_senior',
      url: 'https://www.getonbrd.com/jobs/full-stack-developer-acme',
      postedAt: '2026-11-05T12:04:37.000Z',
      ...overrides.posting,
    },
    latestScore: {
      score: 77,
      seniorityFit: 'stretch',
      promptVersion: 'v1',
      ...overrides.latestScore,
    },
  };
}

// GET /postings/scored/:id adds the description, reasons and gaps to a row.
export function apiPosting(overrides: Partial<ApiRow> = {}): ApiRow {
  return apiRow({
    ...overrides,
    posting: {
      description: 'Build things with TypeScript.',
      ...overrides.posting,
    },
    latestScore: {
      reasons: ['Stack matches his core'],
      gaps: ['Redis'],
      ...overrides.latestScore,
    },
  });
}

export function apiAnswers(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(Response.json(body, { status })),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// Fails the way fetch does when nothing listens on the port.
export function apiIsDown() {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.reject(new TypeError('fetch failed')),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
