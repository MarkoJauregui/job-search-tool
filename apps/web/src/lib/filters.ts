import { PIPELINE_STATUSES, type PipelineStatus } from './api-values';

// Filters live in the query string so a view survives a reload and can be
// bookmarked. null means "not filtered by this".
export type Filters = {
  status: PipelineStatus | null;
  minScore: number | null;
};

// A name used twice in the URL (?status=a&status=b) arrives as an array.
type Query = Record<string, string | string[] | undefined>;

// Anyone can type anything in the address bar, so a bad value means "no
// filter", never an error, and doesn't drop the other filter.
export function parseFilters(query: Query): Filters {
  return {
    status: parseStatus(query.status),
    minScore: parseMinScore(query.minScore),
  };
}

function parseStatus(value: Query[string]): PipelineStatus | null {
  return PIPELINE_STATUSES.find((status) => status === value) ?? null;
}

function parseMinScore(value: Query[string]): number | null {
  // Digits only. Number() alone would also take "", " 60", "6e1" and "0x3c".
  if (typeof value !== 'string' || !/^\d{1,3}$/.test(value)) return null;
  const minScore = Number(value);
  // A minimum of 0 filters nothing.
  return minScore >= 1 && minScore <= 100 ? minScore : null;
}

// Only filters in use get in, so there is one address per view.
function filtersQuery({ status, minScore }: Filters): string {
  const query = new URLSearchParams();
  if (status) query.set('status', status);
  if (minScore) query.set('minScore', String(minScore));
  const search = query.toString();
  return search ? `?${search}` : '';
}

export function filtersHref(filters: Filters): string {
  return `/${filtersQuery(filters)}`;
}

// Carries the list's filters so the posting page can link back to that view,
// even after a reload or in a new tab.
export function postingHref(postingId: number, filters: Filters): string {
  return `/postings/${postingId}${filtersQuery(filters)}`;
}
