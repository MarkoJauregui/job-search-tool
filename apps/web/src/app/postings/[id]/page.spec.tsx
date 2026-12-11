import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  apiAnswers,
  apiIsDown,
  apiPosting,
  TEST_API_URL,
} from '../../../../test/api-stub';
import PostingPage, { generateMetadata } from './page';

// refresh() throws outside a real Server Action call.
vi.mock('next/cache', () => ({ refresh: vi.fn() }));

// What notFound() throws.
const NOT_FOUND = { digest: 'NEXT_HTTP_ERROR_FALLBACK;404' };

// Testing Library can't render an async Server Component. Calling it and
// rendering the result works because nothing inside it is async.
describe('Posting page', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', TEST_API_URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const page = (id = '2106', query: Record<string, string> = {}) =>
    PostingPage({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve(query),
    });
  const renderPage = async (id?: string, query?: Record<string, string>) =>
    render(await page(id, query));

  const fact = (label: string) =>
    screen.getByText(label, { selector: 'dt' }).nextElementSibling;
  const backLink = () =>
    screen.getByRole('link', { name: 'Back to scored postings' });

  it('asks the API for the posting in the address', async () => {
    const fetchMock = apiAnswers(apiPosting());

    await renderPage('2106');

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'http://127.0.0.1:3001/postings/scored/2106',
      expect.anything(),
    );
  });

  it("shows the posting's title, company and score", async () => {
    apiAnswers(
      apiPosting({
        posting: { title: 'Full-Stack Developer', company: 'Acme' },
        latestScore: { score: 77 },
      }),
    );

    await renderPage();

    screen.getByRole('heading', { level: 1, name: 'Full-Stack Developer' });
    screen.getByText('Acme');
    screen.getByText('Score', { selector: '.sr-only' });
    screen.getByText('77');
  });

  it('shows where the job is, its level, its source and the fit', async () => {
    apiAnswers(
      apiPosting({
        posting: {
          source: 'getonboard',
          location: 'Americas',
          workplaceType: 'Remote',
          seniority: 'semi_senior',
        },
        latestScore: { seniorityFit: 'too_senior' },
      }),
    );

    await renderPage();

    expect(fact('Location')?.textContent).toBe('Remote (Americas)');
    expect(fact('Seniority')?.textContent).toBe('Semi-senior');
    expect(fact('Source')?.textContent).toBe('Get on Board');
    expect(fact('Fit')?.textContent).toBe('Too senior');
  });

  // Himalayas' terms: name them as the source, with a visible link to the
  // job on Himalayas. The posting's url is that page.
  it('links the source to the job on Himalayas, in a new tab', async () => {
    apiAnswers(
      apiPosting({
        posting: {
          source: 'himalayas',
          url: 'https://himalayas.app/companies/acme/jobs/backend-123?utm_source=api',
        },
      }),
    );

    await renderPage();

    const source = fact('Source');
    expect(source?.textContent).toMatch(/^Himalayas/);
    const link = within(source as HTMLElement).getByRole('link', {
      name: /^Himalayas/,
    });
    expect(link.getAttribute('href')).toBe(
      'https://himalayas.app/companies/acme/jobs/backend-123?utm_source=api',
    );
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('shows other sources as plain text, not a link', async () => {
    apiAnswers(apiPosting({ posting: { source: 'ashby' } }));

    await renderPage();

    expect(fact('Source')?.textContent).toBe('Ashby');
    expect(
      within(fact('Source') as HTMLElement).queryByRole('link'),
    ).toBeNull();
  });

  it("lists Claude's reasons and the missing skills", async () => {
    apiAnswers(
      apiPosting({
        latestScore: {
          reasons: ['Stack matches his core', 'Argentina is listed'],
          gaps: ['Redis', 'Capacitor'],
        },
      }),
    );

    await renderPage();

    const items = (name: string) =>
      within(screen.getByRole('list', { name }))
        .getAllByRole('listitem')
        .map((item) => item.textContent);
    expect(items('Why this score')).toEqual([
      'Stack matches his core',
      'Argentina is listed',
    ]);
    expect(items('Missing skills')).toEqual(['Redis', 'Capacitor']);
  });

  it('says so when Claude found no missing skills', async () => {
    apiAnswers(apiPosting({ latestScore: { gaps: [] } }));

    await renderPage();

    screen.getByText('None found.');
    expect(screen.queryByRole('list', { name: 'Missing skills' })).toBeNull();
  });

  it('shows the description', async () => {
    apiAnswers(
      apiPosting({
        posting: { description: 'Stack: React.\n\nRemote, full-time.' },
      }),
    );

    await renderPage();

    expect(
      screen.getByRole('region', { name: 'Description' }).textContent,
    ).toContain('Stack: React.\n\nRemote, full-time.');
  });

  it('says so when the posting has no description', async () => {
    apiAnswers(apiPosting({ posting: { description: null } }));

    await renderPage();

    screen.getByText('The source sent no description for this posting.');
  });

  it('links to the original posting, in a new tab', async () => {
    apiAnswers(
      apiPosting({ posting: { url: 'https://jobs.example.com/full-stack' } }),
    );

    await renderPage();

    const link = screen.getByRole('link', {
      name: /^Open the original posting/,
    });
    expect(link.getAttribute('href')).toBe(
      'https://jobs.example.com/full-stack',
    );
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('shows the status, and saves a new one through the API', async () => {
    const fetchMock = apiAnswers(
      apiPosting({
        posting: { id: 2106, title: 'Full-Stack Developer' },
        status: 'shortlisted',
      }),
    );
    await renderPage('2106');
    const select = screen.getByRole<HTMLSelectElement>('combobox', {
      name: /Full-Stack Developer/,
    });
    expect(select.value).toBe('shortlisted');

    fireEvent.change(select, { target: { value: 'applied' } });

    await waitFor(() => expect(select.disabled).toBe(false));
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:3001/pipeline/2106',
      expect.objectContaining({
        method: 'PATCH',
        body: '{"status":"applied"}',
      }),
    );
  });

  describe('the link back to the list', () => {
    it('goes to the whole list when the address has no filters', async () => {
      apiAnswers(apiPosting());

      await renderPage('2106');

      expect(backLink().getAttribute('href')).toBe('/');
    });

    it('keeps the filters in the address', async () => {
      apiAnswers(apiPosting());

      await renderPage('2106', { status: 'applied', minScore: '60' });

      expect(backLink().getAttribute('href')).toBe(
        '/?status=applied&minScore=60',
      );
    });

    it('drops a filter that makes no sense', async () => {
      apiAnswers(apiPosting());

      await renderPage('2106', { status: 'hired', minScore: '60' });

      expect(backLink().getAttribute('href')).toBe('/?minScore=60');
    });

    it('is still there when the API cannot be reached', async () => {
      apiIsDown();

      await renderPage('2106', { status: 'applied' });

      expect(screen.getByRole('alert').textContent).toMatch(
        /Can't reach the API/,
      );
      expect(backLink().getAttribute('href')).toBe('/?status=applied');
    });
  });

  describe('when there is no such posting', () => {
    it('is not found when the API has no scored posting with that id', async () => {
      apiAnswers({ statusCode: 404, message: 'Posting 999 not found' }, 404);

      await expect(page('999')).rejects.toMatchObject(NOT_FOUND);
    });

    it.each(['abc', '0', '-1', '1.5', '99999999999'])(
      'is not found for the id "%s", without asking the API',
      async (id) => {
        const fetchMock = apiAnswers(apiPosting());

        await expect(page(id)).rejects.toMatchObject(NOT_FOUND);
        expect(fetchMock).not.toHaveBeenCalled();
      },
    );
  });
});

describe('Posting page title', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', TEST_API_URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const metadataFor = (id: string) =>
    generateMetadata({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve({}),
    });

  it('names the posting and the company', async () => {
    apiAnswers(
      apiPosting({
        posting: { title: 'Full-Stack Developer', company: 'Acme' },
      }),
    );

    expect(await metadataFor('2106')).toEqual({
      title: 'Full-Stack Developer at Acme · Job search',
    });
  });

  it('says not found when there is no such posting', async () => {
    apiAnswers({ statusCode: 404 }, 404);

    expect(await metadataFor('2106')).toEqual({
      title: 'Not found · Job search',
    });
  });

  it('says not found for an id that is not a number, without asking the API', async () => {
    const fetchMock = apiAnswers(apiPosting());

    expect(await metadataFor('abc')).toEqual({
      title: 'Not found · Job search',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the layout title when the API cannot be reached', async () => {
    apiIsDown();

    expect(await metadataFor('2106')).toEqual({});
  });
});
