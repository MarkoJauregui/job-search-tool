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
  apiRow,
  TEST_API_URL,
} from '../../test/api-stub';
import Home, { generateMetadata } from './page';

// connection() needs a real request from Next, and throws without one.
vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
// So does refresh(), which the save calls.
vi.mock('next/cache', () => ({ refresh: vi.fn() }));

// The page is an async Server Component, which Testing Library can't render
// directly. Calling it like a function and rendering what it returns works,
// because nothing inside it is async.
describe('Scored postings page', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', TEST_API_URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  // The page the way Next calls it: with the query string already split up.
  const page = (query: Record<string, string> = {}) =>
    Home({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(query),
    });
  const renderPage = async (query?: Record<string, string>) =>
    render(await page(query));

  // The ranked list, and each posting in it.
  const RANKED_LIST = { name: 'Scored postings, best score first' };
  const postingRows = () =>
    within(screen.getByRole('list', RANKED_LIST)).getAllByRole('listitem');
  const titles = () =>
    postingRows().map(
      (row) => within(row).getByRole('link').firstChild?.textContent,
    );

  it('lists the postings in the order the API ranked them', async () => {
    apiAnswers([
      apiRow({ posting: { id: 1, title: 'Full-Stack Developer' } }),
      apiRow({ posting: { id: 2, title: 'Backend Engineer' } }),
      apiRow({ posting: { id: 3, title: 'Frontend Engineer' } }),
    ]);

    await renderPage();

    expect(titles()).toEqual([
      'Full-Stack Developer',
      'Backend Engineer',
      'Frontend Engineer',
    ]);
  });

  it("shows a posting's company, score, fit, place and status", async () => {
    apiAnswers([
      apiRow({
        posting: {
          company: 'Globex',
          location: 'Americas',
          workplaceType: 'Remote',
        },
        latestScore: { score: 60, seniorityFit: 'too_senior' },
        status: 'applied',
      }),
    ]);

    await renderPage();

    const [row] = postingRows();
    within(row).getByText('Globex');
    // The box comes first, and says what its number is.
    expect(row.textContent).toMatch(/^Score 60/);
    within(row).getByText('Too senior');
    within(row).getByText('Remote (Americas)');
    expect(within(row).getByRole<HTMLSelectElement>('combobox').value).toBe(
      'applied',
    );
  });

  it('saves a status picked in a row, through the API', async () => {
    const fetchMock = apiAnswers([
      apiRow({ posting: { id: 1, title: 'Backend Engineer' } }),
      apiRow({ posting: { id: 2, title: 'Frontend Engineer' } }),
    ]);
    await renderPage();
    const select = screen.getByRole<HTMLSelectElement>('combobox', {
      name: /Frontend Engineer/,
    });

    fireEvent.change(select, { target: { value: 'shortlisted' } });

    await waitFor(() => expect(select.disabled).toBe(false));
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:3001/pipeline/2',
      expect.objectContaining({
        method: 'PATCH',
        body: '{"status":"shortlisted"}',
      }),
    );
  });

  it("links each title to the posting's own page, in the same tab", async () => {
    apiAnswers([
      apiRow({ posting: { id: 2106, title: 'Full-Stack Developer' } }),
    ]);

    await renderPage();

    const link = screen.getByRole('link', { name: 'Full-Stack Developer' });
    expect(link.getAttribute('href')).toBe('/postings/2106');
    expect(link.hasAttribute('target')).toBe(false);
  });

  it('says how many postings there are', async () => {
    apiAnswers([
      apiRow({ posting: { id: 1 } }),
      apiRow({ posting: { id: 2 } }),
    ]);

    await renderPage();

    screen.getByText('2 postings, best score first.');
  });

  it('says so when nothing is scored yet, with no empty list', async () => {
    apiAnswers([]);

    await renderPage();

    screen.getByText(/No scored postings yet/);
    expect(screen.queryByRole('list', RANKED_LIST)).toBeNull();
  });

  it('shows what went wrong when the API cannot be reached', async () => {
    apiIsDown();

    await renderPage();

    expect(screen.getByRole('alert').textContent).toMatch(
      /Can't reach the API/,
    );
    expect(screen.queryByRole('list', RANKED_LIST)).toBeNull();
  });

  describe('with filters in the URL', () => {
    const fullStack = { id: 1, title: 'Full-Stack Developer' };
    const backend = { id: 2, title: 'Backend Engineer' };
    const frontend = { id: 3, title: 'Frontend Engineer' };

    const apiHasThreePostings = () =>
      apiAnswers([
        apiRow({
          posting: fullStack,
          latestScore: { score: 77 },
          status: 'applied',
        }),
        apiRow({
          posting: backend,
          latestScore: { score: 60 },
          status: 'found',
        }),
        apiRow({
          posting: frontend,
          latestScore: { score: 45 },
          status: 'applied',
        }),
      ]);

    const statusLinks = () =>
      within(screen.getByRole('list', { name: 'Status' })).getAllByRole('link');
    // Its name ends with a count, so only the start is matched.
    const statusLink = (label: string) =>
      within(screen.getByRole('list', { name: 'Status' })).getByRole('link', {
        name: new RegExp(`^${label} `),
      });
    const scoreLinks = () =>
      within(screen.getByRole('list', { name: 'Minimum score' })).getAllByRole(
        'link',
      );
    const scoreLink = (label: string) =>
      within(screen.getByRole('list', { name: 'Minimum score' })).getByRole(
        'link',
        { name: label },
      );

    it('shows only the postings with that status', async () => {
      apiHasThreePostings();

      await renderPage({ status: 'applied' });

      expect(titles()).toEqual(['Full-Stack Developer', 'Frontend Engineer']);
    });

    it('shows only the postings that score the minimum or more', async () => {
      apiHasThreePostings();

      await renderPage({ minScore: '60' });

      expect(titles()).toEqual(['Full-Stack Developer', 'Backend Engineer']);
    });

    it('applies both filters together', async () => {
      apiHasThreePostings();

      await renderPage({ status: 'applied', minScore: '60' });

      expect(titles()).toEqual(['Full-Stack Developer']);
    });

    it("carries the filters into each posting's link", async () => {
      apiHasThreePostings();

      await renderPage({ status: 'applied', minScore: '60' });

      const link = screen.getByRole('link', { name: 'Full-Stack Developer' });
      expect(link.getAttribute('href')).toBe(
        '/postings/1?status=applied&minScore=60',
      );
    });

    it('says how many postings match, out of how many', async () => {
      apiHasThreePostings();

      await renderPage({ status: 'applied' });

      screen.getByText('Showing 2 of 3 postings, best score first.');
    });

    it.each([
      [{ status: 'offer' }, 'No posting has the status Offer.'],
      [{ minScore: '80' }, 'No posting has a score of 80 or more.'],
      [
        { status: 'offer', minScore: '60' },
        'No posting has the status Offer and a score of 60 or more.',
      ],
    ])('says which filters match nothing: %o', async (query, message) => {
      apiHasThreePostings();

      await renderPage(query);

      screen.getByText(message);
      expect(screen.queryByRole('list', RANKED_LIST)).toBeNull();
    });

    it('offers the whole list again when no posting matches', async () => {
      apiHasThreePostings();

      await renderPage({ status: 'offer', minScore: '60' });

      const link = screen.getByRole('link', { name: 'Clear filters' });
      expect(link.getAttribute('href')).toBe('/');
    });

    it('shows every posting when the status is not a real one', async () => {
      apiHasThreePostings();

      await renderPage({ status: 'hired' });

      expect(postingRows()).toHaveLength(3);
      screen.getByText('3 postings, best score first.');
    });

    it('shows every posting when the minimum score is not a number', async () => {
      apiHasThreePostings();

      await renderPage({ minScore: 'abc' });

      expect(postingRows()).toHaveLength(3);
      screen.getByText('3 postings, best score first.');
    });

    it('marks the filters in use', async () => {
      apiHasThreePostings();

      await renderPage({ status: 'applied', minScore: '60' });

      expect(statusLink('Applied').getAttribute('aria-current')).toBe('true');
      expect(statusLink('All').hasAttribute('aria-current')).toBe(false);
      expect(scoreLink('60').getAttribute('aria-current')).toBe('true');
      expect(scoreLink('Any').hasAttribute('aria-current')).toBe(false);
    });

    it('marks All and Any when nothing is filtered', async () => {
      apiHasThreePostings();

      await renderPage();

      expect(statusLink('All').getAttribute('aria-current')).toBe('true');
      expect(scoreLink('Any').getAttribute('aria-current')).toBe('true');
    });

    it('keeps the minimum score when another status is picked', async () => {
      apiHasThreePostings();

      await renderPage({ minScore: '60' });

      expect(statusLink('Found').getAttribute('href')).toBe(
        '/?status=found&minScore=60',
      );
      expect(statusLink('All').getAttribute('href')).toBe('/?minScore=60');
    });

    it('keeps the status when another minimum score is picked', async () => {
      apiHasThreePostings();

      await renderPage({ status: 'applied' });

      expect(scoreLink('40').getAttribute('href')).toBe(
        '/?status=applied&minScore=40',
      );
      expect(scoreLink('Any').getAttribute('href')).toBe('/?status=applied');
    });

    it('says on each status link how many postings it leads to', async () => {
      apiHasThreePostings();

      // Two of the three score 60 or more: one applied, one found.
      await renderPage({ minScore: '60' });

      // "postings" is hidden on screen, and read out by a screen reader.
      expect(statusLinks().map((link) => link.textContent)).toEqual([
        'All 2 postings',
        'Found 1 posting',
        'Shortlisted 0 postings',
        'Applied 1 posting',
        'Interview 0 postings',
        'Offer 0 postings',
        'Rejected 0 postings',
      ]);
    });

    it('offers a minimum score from the URL next to the usual ones', async () => {
      apiHasThreePostings();

      await renderPage({ minScore: '65' });

      expect(scoreLinks().map((link) => link.textContent)).toEqual([
        'Any',
        '40',
        '60',
        '65',
        '80',
      ]);
      expect(scoreLink('65').getAttribute('aria-current')).toBe('true');
    });

    it('takes a posting off a status list once its new status is saved', async () => {
      apiAnswers([
        apiRow({ posting: fullStack, status: 'found' }),
        apiRow({ posting: backend, status: 'found' }),
      ]);
      const view = await renderPage({ status: 'found' });
      const select = screen.getByRole<HTMLSelectElement>('combobox', {
        name: /Backend Engineer/,
      });

      fireEvent.change(select, { target: { value: 'applied' } });
      await waitFor(() => expect(select.disabled).toBe(false));
      // What refresh() makes Next do after a save: render the same address
      // again, with what the API has now.
      apiAnswers([
        apiRow({ posting: fullStack, status: 'found' }),
        apiRow({ posting: backend, status: 'applied' }),
      ]);
      view.rerender(await page({ status: 'found' }));

      expect(titles()).toEqual(['Full-Stack Developer']);
      screen.getByText('Showing 1 of 2 postings, best score first.');
    });

    it('says nothing is scored yet, and offers no filters, when the API has no postings', async () => {
      apiAnswers([]);

      await renderPage({ status: 'applied' });

      screen.getByText(/No scored postings yet/);
      expect(screen.queryByRole('navigation')).toBeNull();
    });
  });
});

describe('Scored postings page title', () => {
  const metadataFor = (query: Record<string, string>) =>
    generateMetadata({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(query),
    });

  it.each([
    [{ status: 'applied' }, 'Applied · Job search'],
    [{ minScore: '60' }, 'Score 60+ · Job search'],
    [{ status: 'applied', minScore: '60' }, 'Applied · Score 60+ · Job search'],
  ])('names the filtered view: %o', async (query, title) => {
    expect(await metadataFor(query)).toEqual({ title });
  });

  it('keeps the layout title when nothing is filtered', async () => {
    expect(await metadataFor({})).toEqual({});
  });

  it('leaves out a filter the page ignores', async () => {
    expect(await metadataFor({ status: 'hired', minScore: '60' })).toEqual({
      title: 'Score 60+ · Job search',
    });
  });
});
