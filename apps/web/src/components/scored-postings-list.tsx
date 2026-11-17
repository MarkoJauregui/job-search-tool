import Link from 'next/link';
import { setPipelineStatus } from '@/app/actions';
import { postingHref, type Filters } from '@/lib/filters';
import { placeLabel } from '@/lib/labels';
import type { ScoredPosting } from '@/lib/scored-postings';
import { Fit, ScoreBox } from './score';
import { StatusSelect } from './status-select';

// The ranked list, in the order it's given. Each posting is an entry: its
// score in a box, the title as the headline, and one line of facts under
// it. It renders on the server. Only the status dropdown runs in the
// browser.
export function ScoredPostingsList({
  postings,
  filters,
}: {
  postings: ScoredPosting[];
  // The filters this list is shown with. Each posting's link carries them,
  // so its page can link back to this same view.
  filters: Filters;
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
          <ScoreBox value={latestScore.score} />
          <div className="min-w-0">
            <Link
              href={postingHref(posting.id, filters)}
              // One request to the API for every posting on screen, for
              // pages I may never open.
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
