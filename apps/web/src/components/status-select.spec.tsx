import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { Problem } from '@/lib/api';
import type { PipelineStatus } from '@/lib/api-values';
import { StatusSelect } from './status-select';

type SaveResult = { ok: true } | Problem;
type Save = (postingId: number, status: PipelineStatus) => Promise<SaveResult>;

// Saves the tests left unfinished. React treats every save still running as
// one group, so a save that never ends would keep the next test's dropdown
// turned off. Each one gets finished after its test.
const unfinished: (() => void)[] = [];

afterEach(async () => {
  await act(async () => {
    for (const finish of unfinished.splice(0)) finish();
  });
});

// A save the test finishes by hand, to look at the dropdown while it saves.
function slowSave() {
  const { promise, resolve, reject } = Promise.withResolvers<SaveResult>();
  unfinished.push(() => resolve({ ok: true }));
  return { save: vi.fn<Save>(() => promise), finish: resolve, fail: reject };
}

const savesFine = () => vi.fn<Save>(() => Promise.resolve({ ok: true }));

function renderSelect(save: Save, status: PipelineStatus = 'found') {
  const dropdown = (saved: PipelineStatus) => (
    <StatusSelect
      postingId={408}
      postingName="Software Engineer at Resend"
      status={saved}
      saveAction={save}
    />
  );
  const view = render(dropdown(status));
  const select = screen.getByRole<HTMLSelectElement>('combobox');
  return {
    select,
    choose: (next: PipelineStatus) =>
      fireEvent.change(select, { target: { value: next } }),
    // What the page does after a save: Next sends the list again, and the
    // dropdown gets the saved status.
    pageRefreshesWith: (saved: PipelineStatus) =>
      view.rerender(dropdown(saved)),
    saveIsOver: () => waitFor(() => expect(select.disabled).toBe(false)),
  };
}

describe('StatusSelect', () => {
  it('shows the current status, with every status to choose from', () => {
    const { select } = renderSelect(savesFine(), 'applied');

    expect(select.value).toBe('applied');
    expect(
      screen.getAllByRole('option').map((option) => option.textContent),
    ).toEqual([
      'Found',
      'Shortlisted',
      'Applied',
      'Interview',
      'Offer',
      'Rejected',
    ]);
  });

  it('is named after its posting, for screen readers', () => {
    renderSelect(savesFine());

    screen.getByRole('combobox', {
      name: 'Status of Software Engineer at Resend',
    });
  });

  it('saves the chosen status for its posting', async () => {
    const save = savesFine();
    const { choose, saveIsOver } = renderSelect(save);

    choose('shortlisted');

    await saveIsOver();
    expect(save).toHaveBeenCalledExactlyOnceWith(408, 'shortlisted');
  });

  it('shows the chosen status and turns itself off while saving', () => {
    const { save } = slowSave();
    const { select, choose } = renderSelect(save);

    choose('applied');

    expect(select.value).toBe('applied');
    expect(select.disabled).toBe(true);
  });

  it('ignores another change while one is being saved', () => {
    const { save } = slowSave();
    const { choose } = renderSelect(save);

    choose('applied');
    choose('interview');

    expect(save).toHaveBeenCalledExactlyOnceWith(408, 'applied');
  });

  it('turns itself back on, showing the saved status, when the save is done', async () => {
    const { save, finish } = slowSave();
    const { select, choose, pageRefreshesWith, saveIsOver } =
      renderSelect(save);
    choose('applied');

    pageRefreshesWith('applied');
    finish({ ok: true });

    await saveIsOver();
    expect(select.value).toBe('applied');
  });

  it('says what went wrong and goes back to the old status when the save fails', async () => {
    const { save, finish } = slowSave();
    const { select, choose, saveIsOver } = renderSelect(save, 'found');
    choose('applied');

    finish({ ok: false, problem: "Can't reach the API." });

    await saveIsOver();
    expect(screen.getByRole('alert').textContent).toBe("Can't reach the API.");
    expect(select.value).toBe('found');
  });

  it('says so when the save never reached the dashboard at all', async () => {
    const { save, fail } = slowSave();
    const { select, choose, saveIsOver } = renderSelect(save, 'found');
    choose('applied');

    fail(new TypeError('Failed to fetch'));

    await saveIsOver();
    expect(screen.getByRole('alert').textContent).toMatch(/wasn't saved/);
    expect(select.value).toBe('found');
  });

  it('clears the old problem when the next save starts', async () => {
    const save = vi
      .fn<Save>()
      .mockResolvedValueOnce({ ok: false, problem: "Can't reach the API." })
      .mockImplementationOnce(slowSave().save);
    const { choose, saveIsOver } = renderSelect(save);
    choose('applied');
    await saveIsOver();
    screen.getByRole('alert');

    choose('applied');

    expect(screen.queryByRole('alert')).toBeNull();
  });

  describe('keyboard focus', () => {
    // A browser moves the focus to the page itself when the focused control
    // is turned off. jsdom doesn't, so the tests do it by hand.
    function browserDropsFocus() {
      document.body.tabIndex = -1;
      document.body.focus();
    }

    afterEach(() => {
      document.body.removeAttribute('tabindex');
    });

    it('comes back to the dropdown after a save', async () => {
      const { save, finish } = slowSave();
      const { select, choose, saveIsOver } = renderSelect(save);
      select.focus();
      choose('applied');
      browserDropsFocus();

      finish({ ok: true });

      await saveIsOver();
      expect(document.activeElement).toBe(select);
    });

    it('stays where it is when it moved somewhere else during the save', async () => {
      const { save, finish } = slowSave();
      const { select, choose, saveIsOver } = renderSelect(save);
      const elsewhere = document.createElement('button');
      document.body.append(elsewhere);
      select.focus();
      choose('applied');
      elsewhere.focus();

      finish({ ok: true });

      await saveIsOver();
      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });

    it('is not taken by a dropdown that never had it', async () => {
      const { save, finish } = slowSave();
      const { select, choose, saveIsOver } = renderSelect(save);
      choose('applied');

      finish({ ok: true });

      await saveIsOver();
      expect(document.activeElement).not.toBe(select);
    });
  });
});
