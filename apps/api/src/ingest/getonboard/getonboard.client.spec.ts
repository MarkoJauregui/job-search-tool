import { GetOnBoardClient } from './getonboard.client.js';

// The smallest job the schema accepts, as the API would send it.
function rawJob(id: string) {
  return {
    id,
    type: 'job',
    attributes: {
      title: `Engineer ${id}`,
      remote: true,
      company: { data: { attributes: { name: 'Acme' } } },
    },
    links: { public_url: `https://www.getonbrd.com/jobs/${id}` },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

// Stands in for the network: answers each request from a list of pages, by
// the `page` number in the URL. The client's own code all runs for real.
function stubApi(pages: unknown[][], totalPages = pages.length) {
  const requests: URL[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input);
      requests.push(url);
      const page = Number(url.searchParams.get('page'));
      return Promise.resolve(
        jsonResponse({
          data: pages[page - 1] ?? [],
          meta: { page, per_page: 120, total_pages: totalPages },
        }),
      );
    }),
  );
  return requests;
}

describe('GetOnBoardClient', () => {
  const client = new GetOnBoardClient();

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('follows the pages to the last one and returns every job', async () => {
    const requests = stubApi([
      [rawJob('a'), rawJob('b')],
      [rawJob('c'), rawJob('d')],
      [rawJob('e')],
    ]);

    const { jobs, skipped } = await client.fetchCategory('programming');

    expect(jobs.map((job) => job.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(skipped).toEqual([]);
    expect(requests.map((url) => url.searchParams.get('page'))).toEqual([
      '1',
      '2',
      '3',
    ]);
  });

  it('asks for the category, the biggest page size and the related records', async () => {
    const requests = stubApi([[rawJob('a')]]);

    await client.fetchCategory('programming');

    const [request] = requests;

    expect(request.origin + request.pathname).toBe(
      'https://www.getonbrd.com/api/v0/categories/programming/jobs',
    );
    expect(request.searchParams.get('per_page')).toBe('120');
    // English country names, which the mapper relies on.
    expect(request.searchParams.get('lang')).toBe('en');
    expect(request.searchParams.getAll('expand[]')).toEqual([
      'company',
      'seniority',
      'location_cities',
      'location_tenants',
      'location_regions',
    ]);
  });

  it('makes one request when there is one page', async () => {
    const requests = stubApi([[rawJob('a')]]);

    await client.fetchCategory('programming');

    expect(requests).toHaveLength(1);
  });

  it('returns nothing for an empty category', async () => {
    const requests = stubApi([], 0);

    expect(await client.fetchCategory('programming')).toEqual({
      jobs: [],
      skipped: [],
    });
    expect(requests).toHaveLength(1);
  });

  // The page count comes from the API. If it's wrong, don't loop on it.
  it('stops at an empty page even if the API says there are more', async () => {
    const requests = stubApi([[rawJob('a')], []], 50);

    const { jobs } = await client.fetchCategory('programming');

    expect(jobs.map((job) => job.id)).toEqual(['a']);
    expect(requests).toHaveLength(2);
  });

  it('gives up when the category has more pages than makes sense', async () => {
    const endless = Array.from({ length: 100 }, (_, i) => [rawJob(`job-${i}`)]);
    const requests = stubApi(endless);

    await expect(client.fetchCategory('programming')).rejects.toThrow(
      'Get on Board category "programming" has more than 25 pages',
    );
    expect(requests).toHaveLength(25);
  });

  it('leaves out a bad job and says which page it was on', async () => {
    stubApi([[rawJob('a')], [{ type: 'job' }, rawJob('b')]]);

    const { jobs, skipped } = await client.fetchCategory('programming');

    expect(jobs.map((job) => job.id)).toEqual(['a', 'b']);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]).toMatch(/^page 2, job #0: id: /);
  });

  it('throws when every job fails, since that means the API changed', async () => {
    stubApi([[{ id: 'x', type: 'job' }], [{ id: 'y', type: 'job' }]]);

    await expect(client.fetchCategory('programming')).rejects.toThrow(
      /Every job failed validation, e\.g\. page 1, job x: attributes: /,
    );
  });

  it('throws on an HTTP error, naming the category and the status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ error: 'Not found' }, 404))),
    );

    await expect(client.fetchCategory('no-such-category')).rejects.toThrow(
      'Get on Board category "no-such-category" returned HTTP 404',
    );
  });
});
