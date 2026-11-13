import { refresh } from 'next/cache';
import { apiAnswers, apiIsDown, TEST_API_URL } from '../../test/api-stub';
import type { PipelineStatus } from '@/lib/api-values';
import { setPipelineStatus } from './actions';

// refresh() only works inside a real Server Action call, and throws here.
vi.mock('next/cache', () => ({ refresh: vi.fn() }));

describe('setPipelineStatus', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', TEST_API_URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('sends the new status to the API for that posting', async () => {
    const fetchMock = apiAnswers({ status: 'applied' });

    const result = await setPipelineStatus(408, 'applied');

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'http://127.0.0.1:3001/pipeline/408',
      expect.objectContaining({
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: '{"status":"applied"}',
      }),
    );
  });

  it('asks Next for the fresh list once the status is saved', async () => {
    apiAnswers({ status: 'applied' });

    await setPipelineStatus(408, 'applied');

    expect(refresh).toHaveBeenCalledOnce();
  });

  it('refuses a status that is not in the pipeline, without calling the API', async () => {
    const fetchMock = apiAnswers({});

    // The types forbid this, but a Server Action is a POST endpoint: a
    // request can carry anything.
    const result = await setPipelineStatus(408, 'hired' as PipelineStatus);

    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, Number.NaN])(
    'refuses %d as a posting id, without calling the API',
    async (postingId) => {
      const fetchMock = apiAnswers({});

      const result = await setPipelineStatus(postingId, 'applied');

      expect(result.ok).toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('says the posting is gone when the API does not know it', async () => {
    apiAnswers({ statusCode: 404, message: 'Posting 999 not found' }, 404);

    const result = await setPipelineStatus(999, 'applied');

    expect(result).toEqual({
      ok: false,
      problem: expect.stringMatching(/no longer/),
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('reports the status when the API answers with another error', async () => {
    apiAnswers({ statusCode: 500, message: 'Internal server error' }, 500);

    const result = await setPipelineStatus(408, 'applied');

    expect(result).toEqual({
      ok: false,
      problem: expect.stringContaining('500'),
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('says the API cannot be reached, and saves nothing', async () => {
    apiIsDown();

    const result = await setPipelineStatus(408, 'applied');

    expect(result).toEqual({
      ok: false,
      problem: expect.stringMatching(/Can't reach the API/),
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('says the change may have been saved when the API takes too long', async () => {
    vi.stubGlobal(
      'fetch',
      // What fetch throws when AbortSignal.timeout runs out.
      vi.fn<typeof fetch>(() =>
        Promise.reject(new DOMException('Timed out', 'TimeoutError')),
      ),
    );

    const result = await setPipelineStatus(408, 'applied');

    expect(result).toEqual({
      ok: false,
      problem: expect.stringMatching(/may still have been saved.*Reload/),
    });
  });
});
