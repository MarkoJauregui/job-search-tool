'use client';

import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from 'react';
import type { Problem } from '@/lib/api';
import { STATUS_LABELS } from '@/lib/labels';
import { PIPELINE_STATUSES, type PipelineStatus } from '@/lib/api-values';

// One posting's pipeline status, as a dropdown that saves the moment a
// status is picked. A Client Component: it runs in the browser, because it
// reacts to the user. The saving itself is a Server Action, handed in as
// `saveAction`.
export function StatusSelect({
  postingId,
  postingName,
  status,
  saveAction,
}: {
  postingId: number;
  // "Software Engineer at Resend". Screen readers hear it with the dropdown.
  postingName: string;
  // The saved status, from the server.
  status: PipelineStatus;
  saveAction: (
    postingId: number,
    status: PipelineStatus,
  ) => Promise<{ ok: true } | Problem>;
}) {
  // The picked status, shown while it's being saved. When the save ends,
  // React falls back to `status`: the new one if it was saved (the page was
  // refreshed), the old one if it wasn't.
  const [shown, showWhileSaving] = useOptimistic(status);
  // isSaving stays true until the save is done and the fresh page is in.
  const [isSaving, startSaving] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);

  const select = useRef<HTMLSelectElement>(null);
  const hadFocus = useRef(false);

  function choose(next: PipelineStatus) {
    // The dropdown is turned off while saving, so this can't normally
    // happen. It's here so a second save can never start by accident: two
    // at once could add the same history row twice.
    if (isSaving) return;

    hadFocus.current = document.activeElement === select.current;
    setProblem(null);
    startSaving(async () => {
      showWhileSaving(next);
      try {
        const result = await saveAction(postingId, next);
        if (!result.ok) setProblem(result.problem);
      } catch {
        // The request never got an answer from this app's own server.
        setProblem(
          'The change wasn\'t saved. Check that "pnpm dev:web" is still running, then try again.',
        );
      }
    });
  }

  // A browser takes keyboard focus away from a control that gets turned
  // off. Hand it back when the save ends, unless it has moved elsewhere.
  useEffect(() => {
    if (isSaving || !hadFocus.current) return;
    hadFocus.current = false;
    const focusWasDropped =
      document.activeElement === document.body ||
      document.activeElement === select.current;
    if (focusWasDropped) select.current?.focus();
  }, [isSaving]);

  // "Found" is every posting I haven't touched, so it stays quiet, and so
  // does a rejection. A status that's still in play is filled with celeste,
  // so the postings I'm working on stand out down the list.
  const quiet = shown === 'found' || shown === 'rejected';
  const tone = quiet
    ? 'border-line bg-page text-muted hover:border-muted'
    : 'border-soft bg-soft text-ink';

  return (
    <div>
      <span className="relative inline-block">
        <select
          ref={select}
          aria-label={`Status of ${postingName}`}
          aria-busy={isSaving}
          value={shown}
          disabled={isSaving}
          onChange={(event) => {
            const next = PIPELINE_STATUSES.find(
              (value) => value === event.target.value,
            );
            if (next) choose(next);
          }}
          className={`w-32 cursor-pointer appearance-none rounded-full border py-1 pr-8 pl-3.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-60 [&>option]:bg-page [&>option]:text-ink ${tone}`}
        >
          {PIPELINE_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        {/* The arrow that says "this opens". Clicks pass through it. */}
        <svg
          aria-hidden
          viewBox="0 0 12 12"
          className={`pointer-events-none absolute top-1/2 right-3 size-3 -translate-y-1/2 fill-none stroke-current stroke-2 ${quiet ? 'text-muted' : 'text-ink'}`}
        >
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </span>
      {problem && (
        <p role="alert" className="mt-1.5 max-w-52 text-sm text-fit-off">
          {problem}
        </p>
      )}
    </div>
  );
}
