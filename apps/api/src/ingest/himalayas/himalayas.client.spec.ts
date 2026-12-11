import { HimalayasClient } from './himalayas.client.js';

// The smallest job the schema accepts, as the API would send it.
function rawJob(slug: string) {
  return {
    guid: `https://himalayas.app/companies/acme/jobs/${slug}`,
    title: `Engineer ${slug}`,
    companyName: 'Acme',
    applicationLink: `https://himalayas.app/companies/acme/jobs/${slug}?utm_source=api`,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

// Stands in for the network: answers each request from a list of pages, by
// the `page` number in the URL. Past the list, pages are empty, which is how
// Himalayas says the results are over.
function stubApi(pages: unknown[][]) {
  const requests: URL[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input);
      requests.push(url);
      const page = Number(url.searchParams.get('page'));
      return Promise.resolve(
        jsonResponse({
          offset: (page - 1) * 20,
          limit: 20,
          totalCount: 999,
          jobs: pages[page - 1] ?? [],
        }),
      );
    }),
  );
  return requests;
}

function stubFetch(response: () => Response) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(response())),
  );
}

// No pause, so the tests don't wait. One test checks the pause itself.
function newClient(): HimalayasClient {
  const client = new HimalayasClient();
  client.pauseMs = 0;
  return client;
}

describe('HimalayasClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('asks the search endpoint for Argentina, entry and mid level, and the query', async () => {
    const requests = stubApi([[rawJob('a')]]);

    await newClient().search('full stack');

    const [request] = requests;
    expect(request.origin + request.pathname).toBe(
      'https://himalayas.app/jobs/api/search',
    );
    expect(request.searchParams.get('q')).toBe('full stack');
    expect(request.searchParams.get('country')).toBe('Argentina');
    expect(request.searchParams.get('seniority')).toBe('Entry-level,Mid-level');
    expect(request.searchParams.get('page')).toBe('1');
  });

  // The docs: pages can be short before the end, and totalCount is only an
  // estimate. Only an empty page means there are no more.
  it('follows the pages until one comes back empty', async () => {
    const requests = stubApi([
      [rawJob('a'), rawJob('b')],
      [rawJob('c')],
      [rawJob('d')],
    ]);

    const { jobs, skipped } = await newClient().search('backend');

    expect(jobs.map((job) => job.title)).toEqual([
      'Engineer a',
      'Engineer b',
      'Engineer c',
      'Engineer d',
    ]);
    expect(skipped).toEqual([]);
    expect(requests.map((url) => url.searchParams.get('page'))).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
  });

  it('returns nothing when the query has no results', async () => {
    const requests = stubApi([]);

    expect(await newClient().search('backend')).toEqual({
      jobs: [],
      skipped: [],
    });
    expect(requests).toHaveLength(1);
  });

  it('gives up when a query has more pages than makes sense', async () => {
    const endless = Array.from({ length: 100 }, (_, i) => [rawJob(`job-${i}`)]);
    const requests = stubApi(endless);

    await expect(newClient().search('developer')).rejects.toThrow(
      'Himalayas search "developer" has more than 30 pages',
    );
    expect(requests).toHaveLength(30);
  });

  it('waits between requests, so it stays under the rate limit', async () => {
    vi.useFakeTimers();
    const requests = stubApi([[rawJob('a')], [rawJob('b')]]);
    const client = new HimalayasClient();
    client.pauseMs = 1500;

    const done = client.search('backend');
    await vi.advanceTimersByTimeAsync(0);
    expect(requests).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1499);
    expect(requests).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(requests).toHaveLength(2);

    await vi.advanceTimersByTimeAsync(1500);
    await done;
    expect(requests).toHaveLength(3);
  });

  // The service runs the queries back to back with the same client.
  it('also waits between the last page of one query and the next query', async () => {
    vi.useFakeTimers();
    const requests = stubApi([]);
    const client = new HimalayasClient();
    client.pauseMs = 1500;

    await client.search('backend');
    const next = client.search('frontend');
    await vi.advanceTimersByTimeAsync(1499);
    expect(requests).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1);
    await next;
    expect(requests).toHaveLength(2);
  });

  it('leaves out a bad job and says which page it was on', async () => {
    stubApi([[rawJob('a')], [{ title: 'No guid' }, rawJob('b')]]);

    const { jobs, skipped } = await newClient().search('backend');

    expect(jobs.map((job) => job.title)).toEqual(['Engineer a', 'Engineer b']);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]).toMatch(/^page 2, job #0: guid: /);
  });

  it('throws when every job fails, since that means the API changed', async () => {
    stubApi([[{ title: 'x' }], [{ title: 'y' }]]);

    await expect(newClient().search('backend')).rejects.toThrow(
      /Every job failed validation, e\.g\. page 1, job #0: /,
    );
  });

  it('throws on an HTTP error, naming the query, the page and the status', async () => {
    stubFetch(() => jsonResponse({ error: 'Not found' }, 404));

    await expect(newClient().search('backend')).rejects.toThrow(
      'Himalayas search "backend" page 1 returned HTTP 404',
    );
  });

  // Like an HTML error page from a proxy, sent with a 200.
  it('throws when the answer is not JSON', async () => {
    stubFetch(
      () =>
        new Response('<html><body>Just a moment...</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        }),
    );

    await expect(newClient().search('backend')).rejects.toThrow(
      'Himalayas search "backend" page 1 did not return JSON',
    );
  });

  it('throws when the answer is JSON but not a page of jobs', async () => {
    stubFetch(() => jsonResponse({ error: 'Bad request' }));

    await expect(newClient().search('backend')).rejects.toThrow(
      /Himalayas search "backend" page 1 is not a page of jobs: jobs: /,
    );
  });
});
