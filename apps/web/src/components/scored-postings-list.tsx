import { setPipelineStatus } from '@/app/actions';
import { FIT_LABELS, placeLabel } from '@/lib/labels';
import type { SeniorityFit } from '@/lib/api-values';
import { scoreBand, type ScoreBand } from '@/lib/score-bands';
import type { ScoredPosting } from '@/lib/scored-postings';
import { StatusSelect } from './status-select';

// The ranked list, in the order it's given. Each posting is an entry: its
// score in a box, the title as the headline, and one line of facts under
// it. It renders on the server. Only the status dropdown runs in the
// browser.
export function ScoredPostingsList({
  postings,
}: {
  postings: ScoredPosting[];
}) {
  return (
    // -mx-3 lets an entry's hover color reach past its text, while the text
    // stays in line with the heading above.
    <ol
      aria-label="Scored postings, best score first"
      className="-mx-3 mt-4 border-t border-line"
    >
      {postings.map(({ posting, latestScore, status }) => (
        <li
          key={posting.id}
          // On a phone the status goes under the facts. From sm up it gets
          // its own column on the right.
          className="grid grid-cols-[2.75rem_1fr] gap-x-4 gap-y-3 border-b border-line px-3 py-5 hover:bg-row-hover sm:grid-cols-[2.75rem_1fr_auto] sm:gap-x-6"
        >
          <Score value={latestScore.score} />
          <div className="min-w-0">
            <a
              href={posting.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-sm text-[1.0625rem] leading-snug font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span>{posting.title}</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              <span className="font-medium text-ink">{posting.company}</span>
              <span>{placeLabel(posting)}</span>
              <Fit fit={latestScore.seniorityFit} />
            </div>
          </div>
          <div className="col-start-2 sm:col-start-3 sm:row-start-1">
            <StatusSelect
              postingId={posting.id}
              postingName={`${posting.title} at ${posting.company}`}
              status={status}
              saveAction={setPipelineStatus}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

// The darker the box, the better the fit.
const BOX_TONES: Record<ScoreBand, string> = {
  strong: 'bg-score-strong text-score-strong-ink',
  good: 'bg-score-good text-score-good-ink',
  stretch: 'bg-score-stretch text-score-stretch-ink',
  poor: 'bg-score-poor text-score-poor-ink',
};

// The score in a square box, shaded by its band.
function Score({ value }: { value: number }) {
  return (
    <div
      className={`flex size-11 items-center justify-center rounded-md text-lg leading-none font-bold tabular-nums font-stretch-[112%] ${BOX_TONES[scoreBand(value)]}`}
    >
      {/* Without a column header, a screen reader needs to hear what the
          number is. */}
      <span className="sr-only">Score </span>
      {value}
    </div>
  );
}

const FIT_DOTS: Record<SeniorityFit, string> = {
  good: 'bg-fit-good',
  stretch: 'bg-fit-stretch',
  too_senior: 'bg-fit-off',
  too_junior: 'bg-fit-off',
  unclear: 'bg-fit-unclear',
};

// A colored dot and the word. The word carries the meaning, the dot only
// makes a column of them quicker to scan.
function Fit({ fit }: { fit: SeniorityFit }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className={`size-2 rounded-full ${FIT_DOTS[fit]}`} />
      {FIT_LABELS[fit]}
    </span>
  );
}
