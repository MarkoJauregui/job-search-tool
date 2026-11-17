import {
  apiAnswers,
  apiIsDown,
  apiPosting,
  apiRow,
  TEST_API_URL,
} from '../../test/api-stub';
import {
  loadScoredPosting,
  loadScoredPostings,
  parsePostingId,
} from './scored-postings';

describe('loadScoredPostings', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', TEST_API_URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('asks the API in API_URL, and never reuses an old answer', async () => {
    const fetchMock = apiAnswers([]);

    await loadScoredPostings();

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'http://127.0.0.1:3001/postings/scored',
      expect.objectContaining({ cache: 'no-store' }),
    );
  });

  it('gives up on the API after a time limit', async () => {
    const fetchMock = apiAnswers([]);

    await loadScoredPostings();

    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('copes with an API_URL that ends in a slash', async () => {
    vi.stubEnv('API_URL', 'http://127.0.0.1:3001/');
    const fetchMock = apiAnswers([]);

    await loadScoredPostings();

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://127.0.0.1:3001/postings/scored',
    );
  });

  it('returns the postings in the order the API ranked them', async () => {
    apiAnswers([
      apiRow({ posting: { id: 1, title: 'Best' } }),
      apiRow({ posting: { id: 2, title: 'Second' }, status: 'applied' }),
    ]);

    const result = await loadScoredPostings();

    expect(result).toMatchObject({
      ok: true,
      postings: [
        { posting: { id: 1, title: 'Best' }, status: 'found' },
        { posting: { id: 2, title: 'Second' }, status: 'applied' },
      ],
    });
  });

  it('says how to set API_URL when it is missing, without calling anything', async () => {
    vi.stubEnv('API_URL', undefined);
    const fetchMock = apiAnswers([]);

    const result = await loadScoredPostings();

    expect(result).toEqual({
      ok: false,
      problem: expect.stringContaining('apps/web/.env'),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses an API_URL that is not a web address', async () => {
    vi.stubEnv('API_URL', 'localhost:3001');
    const fetchMock = apiAnswers([]);

    const result = await loadScoredPostings();

    expect(result).toEqual({
      ok: false,
      problem: expect.stringContaining('API_URL'),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says the API cannot be reached, and how to start it', async () => {
    apiIsDown();

    const result = await loadScoredPostings();

    expect(result).toEqual({
      ok: false,
      problem: expect.stringMatching(/reach the API at .*3001.*pnpm dev/),
    });
  });

  it('says the API took too long, instead of saying it is down', async () => {
    vi.stubGlobal(
      'fetch',
      // What fetch throws when AbortSignal.timeout runs out.
      vi.fn<typeof fetch>(() =>
        Promise.reject(new DOMException('Timed out', 'TimeoutError')),
      ),
    );

    const result = await loadScoredPostings();

    expect(result).toEqual({
      ok: false,
      problem: expect.stringMatching(
        /at .*3001 didn't answer within 5 seconds/,
      ),
      timedOut: true,
    });
  });

  it('reports the status when the API answers with an error', async () => {
    apiAnswers({ statusCode: 500, message: 'Internal server error' }, 500);

    const result = await loadScoredPostings();

    expect(result).toEqual({
      ok: false,
      problem: expect.stringContaining('500'),
    });
  });

  it('refuses a row with a status the page does not know', async () => {
    apiAnswers([apiRow({ status: 'hired' })]);

    const result = await loadScoredPostings();

    expect(result).toEqual({
      ok: false,
      problem: expect.stringContaining('0.status'),
    });
  });

  it('refuses an answer that is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => Promise.resolve(new Response('<html>'))),
    );

    const result = await loadScoredPostings();

    expect(result.ok).toBe(false);
  });
});

describe('loadScoredPosting', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', TEST_API_URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('asks the API for that one posting', async () => {
    const fetchMock = apiAnswers(apiPosting());

    await loadScoredPosting(408);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'http://127.0.0.1:3001/postings/scored/408',
      expect.objectContaining({ cache: 'no-store' }),
    );
  });

  it('returns the posting with its description, reasons and gaps', async () => {
    apiAnswers(
      apiPosting({
        posting: { id: 408, description: 'Build things.' },
        latestScore: { reasons: ['Stack matches'], gaps: ['AWS'] },
        status: 'applied',
      }),
    );

    const result = await loadScoredPosting(408);

    expect(result).toMatchObject({
      ok: true,
      scored: {
        posting: {
          id: 408,
          source: 'getonboard',
          description: 'Build things.',
        },
        latestScore: { score: 77, reasons: ['Stack matches'], gaps: ['AWS'] },
        status: 'applied',
      },
    });
  });

  it('has no posting, and no problem, when the API answers 404', async () => {
    apiAnswers({ statusCode: 404, message: 'Posting 408 not found' }, 404);

    const result = await loadScoredPosting(408);

    expect(result).toEqual({ ok: true, scored: null });
  });

  it('reports the status when the API answers with another error', async () => {
    apiAnswers({ statusCode: 500, message: 'Internal server error' }, 500);

    const result = await loadScoredPosting(408);

    expect(result).toEqual({
      ok: false,
      problem: expect.stringMatching(/500 for \/postings\/scored\/408/),
    });
  });

  it('says the API cannot be reached', async () => {
    apiIsDown();

    const result = await loadScoredPosting(408);

    expect(result).toEqual({
      ok: false,
      problem: expect.stringContaining("Can't reach the API"),
    });
  });

  it('refuses an answer without the reasons', async () => {
    // A row of the list: no description, reasons or gaps.
    apiAnswers(apiRow());

    const result = await loadScoredPosting(408);

    expect(result).toEqual({
      ok: false,
      problem: expect.stringContaining('latestScore.reasons'),
    });
  });

  it('refuses a posting whose link is not a web address', async () => {
    apiAnswers(apiPosting({ posting: { url: 'javascript:alert(1)' } }));

    const result = await loadScoredPosting(408);

    expect(result).toEqual({
      ok: false,
      problem: expect.stringContaining('posting.url'),
    });
  });
});

describe('parsePostingId', () => {
  it('reads a whole number', () => {
    expect(parsePostingId('408')).toBe(408);
  });

  it.each(['abc', '', '0', '-1', '1.5', ' 408', '0408', '4e2', '99999999999'])(
    'reads "%s" as no id',
    (text) => {
      expect(parsePostingId(text)).toBeNull();
    },
  );

  it('reads the biggest id the database can hold, and nothing above it', () => {
    expect(parsePostingId('2147483647')).toBe(2147483647);
    expect(parsePostingId('2147483648')).toBeNull();
  });
});
