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

// saveAction is a Server Action, passed in so tests can stub it.
export function StatusSelect({
  postingId,
  postingName,
  status,
  saveAction,
}: {
  postingId: number;
  postingName: string;
  status: PipelineStatus;
  saveAction: (
    postingId: number,
    status: PipelineStatus,
  ) => Promise<{ ok: true } | Problem>;
}) {
  // When the save ends, React falls back to `status`: the new one if the
  // page was refreshed, the old one if the save failed.
  const [shown, showWhileSaving] = useOptimistic(status);
  // Stays true until the fresh page is in, not just until the save returns.
  const [isSaving, startSaving] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);

  const select = useRef<HTMLSelectElement>(null);
  const hadFocus = useRef(false);

  function choose(next: PipelineStatus) {
    // Disabled while saving anyway; two saves at once could add the same
    // history row twice.
    if (isSaving) return;

    hadFocus.current = document.activeElement === select.current;
    setProblem(null);
    startSaving(async () => {
      showWhileSaving(next);
      try {
        const result = await saveAction(postingId, next);
        if (!result.ok) setProblem(result.problem);
      } catch {
        // This app's own server never answered.
        setProblem(
          'The change wasn\'t saved. Check that "pnpm dev:web" is still running, then try again.',
        );
      }
    });
  }

  // Browsers drop focus from a control that gets disabled. Hand it back
  // when the save ends, unless it has moved elsewhere.
  useEffect(() => {
    if (isSaving || !hadFocus.current) return;
    hadFocus.current = false;
    const focusWasDropped =
      document.activeElement === document.body ||
      document.activeElement === select.current;
    if (focusWasDropped) select.current?.focus();
  }, [isSaving]);

  // Untouched and rejected postings stay quiet so the ones in play stand out.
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
