// Test helpers: a row the way GET /postings/scored sends it, one posting the
// way GET /postings/scored/:id sends it, and a stand-in for the API so no
// test needs the real one running.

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
      company: 'Blueworks CRM',
      title: 'Full-Stack Developer',
      location: 'Remote (Brazil, Argentina)',
      workplaceType: 'Remote',
      seniority: 'semi_senior',
      url: 'https://www.getonbrd.com/jobs/full-stack-developer-blueworks',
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

// A row, plus what only the posting's own page gets: the description, and
// Claude's reasons and gaps.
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

// Makes every fetch answer with this body and status.
export function apiAnswers(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(Response.json(body, { status })),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// Makes every fetch fail the way it does when nothing listens on the port.
export function apiIsDown() {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.reject(new TypeError('fetch failed')),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
