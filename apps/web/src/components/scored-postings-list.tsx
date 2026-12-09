import Link from 'next/link';
import { setPipelineStatus } from '@/app/actions';
import { postingHref, type Filters } from '@/lib/filters';
import { placeLabel } from '@/lib/labels';
import type { ScoredPosting } from '@/lib/scored-postings';
import { Fit, ScoreBox } from './score';
import { StatusSelect } from './status-select';

export function ScoredPostingsList({
  postings,
  filters,
}: {
  postings: ScoredPosting[];
  filters: Filters;
}) {
  return (
    // -mx-3 lets the hover color reach past the text, which stays aligned
    // with the heading.
    <ol
      aria-label="Scored postings, best score first"
      className="-mx-3 mt-4 border-t border-line"
    >
      {postings.map(({ posting, latestScore, status }) => (
        <li
          key={posting.id}
          className="grid grid-cols-[2.75rem_1fr] gap-x-4 gap-y-3 border-b border-line px-3 py-5 hover:bg-row-hover sm:grid-cols-[2.75rem_1fr_auto] sm:gap-x-6"
        >
          <ScoreBox value={latestScore.score} />
          <div className="min-w-0">
            <Link
              href={postingHref(posting.id, filters)}
              // Would hit the API once per posting on screen.
              prefetch={false}
              className="rounded-sm text-[1.0625rem] leading-snug font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {posting.title}
            </Link>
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
