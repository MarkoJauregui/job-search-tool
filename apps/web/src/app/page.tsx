import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { PostingFilters } from '@/components/posting-filters';
import { ScoredPostingsList } from '@/components/scored-postings-list';
import { filtersHref, parseFilters, type Filters } from '@/lib/filters';
import { APP_NAME, STATUS_LABELS } from '@/lib/labels';
import { loadScoredPostings, type ScoredPosting } from '@/lib/scored-postings';

// The tab title names the filtered view, "Applied · Score 60+ · Job search",
// so a bookmark or an entry in the Back menu says which view it is. It's
// built whole here: a title.template in the root layout wouldn't reach this
// page, since both are the same route segment.
export async function generateMetadata({
  searchParams,
}: PageProps<'/'>): Promise<Metadata> {
  const { status, minScore } = parseFilters(await searchParams);
  const view: string[] = [];
  if (status) view.push(STATUS_LABELS[status]);
  if (minScore) view.push(`Score ${minScore}+`);
  // Nothing filtered: the layout's title stays.
  return view.length > 0 ? { title: [...view, APP_NAME].join(' · ') } : {};
}

// The ranked list. A Server Component: it asks the API on the server for
// every page load and sends finished HTML, so the browser never calls the API.
export default async function Home({ searchParams }: PageProps<'/'>) {
  // Render on every request, whatever happens below. Reading searchParams
  // does that too, but this says it on purpose: as a static page, a build
  // with no API_URL would save the error message and keep serving it after
  // .env is fixed.
  await connection();
  const filters = parseFilters(await searchParams);
  const result = await loadScoredPostings();

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:px-10 sm:py-16">
      {/* Archivo's wide end, at a heavy weight: the one place the page
          raises its voice besides the score boxes. */}
      <h1 className="text-[2.25rem] leading-[1.05] font-[780] tracking-[-0.02em] font-stretch-[118%] sm:text-[2.75rem]">
        Scored postings
      </h1>
      {result.ok ? (
        <RankedList postings={result.postings} filters={filters} />
      ) : (
        <p
          role="alert"
          className="mt-8 max-w-prose border-l-4 border-fit-off bg-row-hover py-3 pr-4 pl-4"
        >
          {result.problem}
        </p>
      )}
    </main>
  );
}

function RankedList({
  postings,
  filters,
}: {
  postings: ScoredPosting[];
  filters: Filters;
}) {
  if (postings.length === 0) {
    return (
      <p className="mt-8 max-w-prose text-muted">
        No scored postings yet. Pull jobs with &quot;pnpm ingest&quot;, then
        score them with &quot;pnpm score&quot;.
      </p>
    );
  }

  // The API sends every scored posting, and the filtering happens here, on
  // the server. In two steps, because the status links need the first one.
  const scoredEnough = postings.filter(
    ({ latestScore }) => latestScore.score >= (filters.minScore ?? 0),
  );
  const shown = filters.status
    ? scoredEnough.filter(({ status }) => status === filters.status)
    : scoredEnough;

  return (
    <>
      <PostingFilters filters={filters} scoredEnough={scoredEnough} />
      {/* <output>, so a screen reader reads the new count when a filter
          changes, or when a posting leaves the list after a status change. */}
      <output className="mt-10 block text-[0.9375rem] text-muted">
        {summary(shown.length, postings.length, filters)}
      </output>
      {shown.length === 0 ? (
        <p className="mt-3">
          <Link
            href={filtersHref({ status: null, minScore: null })}
            prefetch={false}
            className="rounded-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Clear filters
          </Link>
        </p>
      ) : (
        <ScoredPostingsList postings={shown} filters={filters} />
      )}
    </>
  );
}

// One line on what the list below holds.
function summary(shown: number, total: number, filters: Filters): string {
  const wanted: string[] = [];
  if (filters.status) {
    wanted.push(`the status ${STATUS_LABELS[filters.status]}`);
  }
  if (filters.minScore) {
    wanted.push(`a score of ${filters.minScore} or more`);
  }

  const all = total === 1 ? '1 posting' : `${total} postings`;
  if (wanted.length === 0) return `${all}, best score first.`;
  if (shown === 0) return `No posting has ${wanted.join(' and ')}.`;
  return `Showing ${shown} of ${all}, best score first.`;
}
