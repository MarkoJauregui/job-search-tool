import Link from 'next/link';
import type { ReactNode } from 'react';
import { PIPELINE_STATUSES } from '@/lib/api-values';
import { filtersHref, type Filters } from '@/lib/filters';
import { STATUS_LABELS } from '@/lib/labels';
import { SCORE_BANDS } from '@/lib/score-bands';
import type { ScoredPosting } from '@/lib/scored-postings';

const USUAL_MIN_SCORES: number[] = SCORE_BANDS.map(({ from }) => from)
  .filter((from) => from > 0)
  .toSorted((a, b) => a - b);

// Plain links, not a form: no code in the browser, and Back returns to the
// previous view.
export function PostingFilters({
  filters,
  scoredEnough,
}: {
  filters: Filters;
  // Passing the minimum score, whatever their status.
  scoredEnough: ScoredPosting[];
}) {
  // A minimum typed into the address bar gets its own link, so the row
  // always shows the one in use.
  const minScores = [...USUAL_MIN_SCORES];
  if (filters.minScore && !minScores.includes(filters.minScore)) {
    minScores.push(filters.minScore);
    minScores.sort((a, b) => a - b);
  }

  return (
    <nav aria-label="Filters" className="mt-10 flex flex-col gap-3">
      <FilterGroup id="filter-status" label="Status">
        <FilterLink
          href={filtersHref({ ...filters, status: null })}
          current={filters.status === null}
          className={APART_AFTER}
        >
          All <Count value={scoredEnough.length} />
        </FilterLink>
        {PIPELINE_STATUSES.map((status) => (
          <FilterLink
            key={status}
            href={filtersHref({ ...filters, status })}
            current={filters.status === status}
            // Rejected is a way out of the pipeline, not the next step.
            className={status === 'rejected' ? APART_BEFORE : undefined}
          >
            {STATUS_LABELS[status]}{' '}
            <Count
              value={
                scoredEnough.filter((posting) => posting.status === status)
                  .length
              }
            />
          </FilterLink>
        ))}
      </FilterGroup>
      <FilterGroup id="filter-min-score" label="Minimum score">
        <FilterLink
          href={filtersHref({ ...filters, minScore: null })}
          current={filters.minScore === null}
        >
          Any
        </FilterLink>
        {minScores.map((minScore) => (
          <FilterLink
            key={minScore}
            href={filtersHref({ ...filters, minScore })}
            current={filters.minScore === minScore}
          >
            {minScore}
          </FilterLink>
        ))}
      </FilterGroup>
    </nav>
  );
}

const APART_AFTER = 'sm:mr-2 sm:border-r sm:border-line sm:pr-3';
const APART_BEFORE = 'sm:ml-2 sm:border-l sm:border-line sm:pl-3';

function FilterGroup({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <span id={id} className="w-full text-[0.8125rem] text-muted sm:w-28">
        {label}
      </span>
      <ul aria-labelledby={id} className="flex flex-wrap items-center gap-1">
        {children}
      </ul>
    </div>
  );
}

function FilterLink({
  href,
  current,
  className,
  children,
}: {
  href: string;
  current: boolean;
  className?: string;
  children: ReactNode;
}) {
  const tone = current
    ? 'bg-soft text-ink'
    : 'text-muted hover:text-ink hover:underline hover:decoration-line hover:underline-offset-4';
  return (
    <li className={className}>
      <Link
        href={href}
        // Same page, rendered fresh on each request: prefetching gains nothing.
        prefetch={false}
        aria-current={current ? 'true' : undefined}
        className={`block rounded-full px-3 py-1 text-[0.9375rem] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${tone}`}
      >
        {children}
      </Link>
    </li>
  );
}

// Screen readers hear "Found 2 postings", not just "Found 2".
function Count({ value }: { value: number }) {
  return (
    <span className="font-normal tabular-nums">
      {value}
      <span className="sr-only">{value === 1 ? ' posting' : ' postings'}</span>
    </span>
  );
}
