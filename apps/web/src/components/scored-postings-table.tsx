import { setPipelineStatus } from '@/app/actions';
import { FIT_LABELS, placeLabel } from '@/lib/labels';
import type { SeniorityFit } from '@/lib/api-values';
import type { ScoredPosting } from '@/lib/scored-postings';
import { StatusSelect } from './status-select';

// The ranked list as a table, in the order it's given. It renders on the
// server. Only the status dropdown in each row runs in the browser.
export function ScoredPostingsTable({
  postings,
}: {
  postings: ScoredPosting[];
}) {
  return (
    // On a narrow screen the table scrolls sideways instead of squashing.
    <div className="mt-8 overflow-x-auto">
      <table className="w-full min-w-176 border-collapse text-left">
        <caption className="sr-only">Scored postings, best score first</caption>
        <thead>
          <tr className="border-b border-line text-sm text-muted">
            <th scope="col" className="w-36 py-2 pr-6 font-medium">
              Score
            </th>
            <th scope="col" className="py-2 pr-6 font-medium">
              Posting
            </th>
            <th scope="col" className="py-2 pr-6 font-medium">
              Fit
            </th>
            <th scope="col" className="py-2 pr-6 font-medium">
              Location
            </th>
            <th scope="col" className="py-2 font-medium">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {postings.map(({ posting, latestScore, status }) => (
            <tr key={posting.id} className="border-b border-line align-top">
              <td className="py-4 pr-6">
                <Score value={latestScore.score} />
              </td>
              {/* The title names the row, so it's the row's header cell. */}
              <th scope="row" className="py-4 pr-6 font-normal">
                <a
                  href={posting.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  <span>{posting.title}</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <div className="mt-0.5 text-sm text-muted">
                  {posting.company}
                </div>
              </th>
              <td className="py-4 pr-6">
                <Fit fit={latestScore.seniorityFit} />
              </td>
              <td className="max-w-60 py-4 pr-6">{placeLabel(posting)}</td>
              <td className="py-4">
                <StatusSelect
                  postingId={posting.id}
                  postingName={`${posting.title} at ${posting.company}`}
                  status={status}
                  saveAction={setPipelineStatus}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// How much stroke every score gets, so the number always sits on it.
const NUMBER_WIDTH = '2.75rem';

// The number on a highlighter stroke. The stroke always covers the number,
// and the rest of the column fills in step with the score: 0 stops right
// after the number, 100 reaches the end.
function Score({ value }: { value: number }) {
  return (
    <div className="relative w-28">
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 -skew-x-6 rounded-sm bg-marker"
        style={{
          width: `calc(${NUMBER_WIDTH} + (100% - ${NUMBER_WIDTH}) * ${value / 100})`,
        }}
      />
      <span className="relative block px-2 text-2xl leading-9 font-semibold tabular-nums">
        {value}
      </span>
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
