import Link from 'next/link';
import type { ReactNode } from 'react';
import { PIPELINE_STATUSES } from '@/lib/api-values';
import { filtersHref, type Filters } from '@/lib/filters';
import { STATUS_LABELS } from '@/lib/labels';
import type { ScoredPosting } from '@/lib/scored-postings';

// Where each band of the API's scoring prompt starts: a stretch, a good fit,
// a strong fit (scoring-prompt.ts in apps/api).
const USUAL_MIN_SCORES = [40, 60, 80];

// The two filters, as rows of links. A filter is only an address
// (/?status=applied&minScore=60), so picking one is following a link: no
// form, no code in the browser, and Back returns to the view before.
export function PostingFilters({
  filters,
  scoredEnough,
}: {
  filters: Filters;
  // The postings that pass the minimum score, whatever their status. Each
  // status link counts the ones it leads to.
  scoredEnough: ScoredPosting[];
}) {
  // A minimum typed into the address bar gets its own link, so the row
  // always shows which one is in use.
  const minScores = [...USUAL_MIN_SCORES];
  if (filters.minScore && !minScores.includes(filters.minScore)) {
    minScores.push(filters.minScore);
    minScores.sort((a, b) => a - b);
  }

  return (
    <nav aria-label="Filters" className="mt-6 flex flex-col gap-2">
      <FilterGroup id="filter-status" label="Status">
        <FilterLink
          href={filtersHref({ ...filters, status: null })}
          current={filters.status === null}
        >
          All <Count value={scoredEnough.length} />
        </FilterLink>
        {PIPELINE_STATUSES.map((status) => (
          <FilterLink
            key={status}
            href={filtersHref({ ...filters, status })}
            current={filters.status === status}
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
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      {/* Beside its links on a wide screen, above them on a phone. */}
      <span id={id} className="w-full text-sm text-muted sm:w-28">
        {label}
      </span>
      <ul aria-labelledby={id} className="flex flex-wrap gap-1">
        {children}
      </ul>
    </div>
  );
}

function FilterLink({
  href,
  current,
  children,
}: {
  href: string;
  current: boolean;
  children: ReactNode;
}) {
  // The filter in use gets the dark border, like a status that's in play.
  const tone = current
    ? 'border-ink text-ink'
    : 'border-transparent text-muted hover:border-line hover:text-ink';
  return (
    <li>
      <Link
        href={href}
        // Every one of these is this same page, rendered fresh on each
        // request. There is nothing to fetch ahead of the click.
        prefetch={false}
        aria-current={current ? 'true' : undefined}
        className={`block rounded-sm border px-2 py-0.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${tone}`}
      >
        {children}
      </Link>
    </li>
  );
}

// The number of postings a status link leads to. A screen reader also hears
// the word, so the link is "Found 2 postings", not just "Found 2".
function Count({ value }: { value: number }) {
  return (
    <span className="font-normal tabular-nums opacity-70">
      {value}
      <span className="sr-only">{value === 1 ? ' posting' : ' postings'}</span>
    </span>
  );
}
