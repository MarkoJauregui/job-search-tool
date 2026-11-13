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
import Home from './page';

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

  // Every table row except the header.
  const postingRows = () => screen.getAllByRole('row').slice(1);

  it('lists the postings in the order the API ranked them', async () => {
    apiAnswers([
      apiRow({ posting: { id: 1, title: 'Full-Stack Developer' } }),
      apiRow({ posting: { id: 2, title: 'Backend Engineer' } }),
      apiRow({ posting: { id: 3, title: 'Frontend Engineer' } }),
    ]);

    render(await Home());

    const titles = postingRows().map(
      (row) => within(row).getByRole('link').firstChild?.textContent,
    );
    expect(titles).toEqual([
      'Full-Stack Developer',
      'Backend Engineer',
      'Frontend Engineer',
    ]);
  });

  it("shows a posting's company, score, fit, place and status", async () => {
    apiAnswers([
      apiRow({
        posting: {
          company: 'Resend',
          location: 'Americas',
          workplaceType: 'Remote',
        },
        latestScore: { score: 60, seniorityFit: 'too_senior' },
        status: 'applied',
      }),
    ]);

    render(await Home());

    const [row] = postingRows();
    within(row).getByText('Resend');
    within(row).getByText('60');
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
    render(await Home());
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

  it('links each title to the posting, in a new tab', async () => {
    apiAnswers([
      apiRow({
        posting: {
          title: 'Full-Stack Developer',
          url: 'https://jobs.example.com/full-stack',
        },
      }),
    ]);

    render(await Home());

    const link = screen.getByRole('link', { name: /^Full-Stack Developer/ });
    expect(link.getAttribute('href')).toBe(
      'https://jobs.example.com/full-stack',
    );
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('says how many postings there are', async () => {
    apiAnswers([
      apiRow({ posting: { id: 1 } }),
      apiRow({ posting: { id: 2 } }),
    ]);

    render(await Home());

    screen.getByText('2 postings, best score first.');
  });

  it('says so when nothing is scored yet, with no empty table', async () => {
    apiAnswers([]);

    render(await Home());

    screen.getByText(/No scored postings yet/);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows what went wrong when the API cannot be reached', async () => {
    apiIsDown();

    render(await Home());

    expect(screen.getByRole('alert').textContent).toMatch(
      /Can't reach the API/,
    );
    expect(screen.queryByRole('table')).toBeNull();
  });
});
