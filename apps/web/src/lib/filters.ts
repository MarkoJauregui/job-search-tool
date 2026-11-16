import { PIPELINE_STATUSES, type PipelineStatus } from './api-values';

// Which postings the ranked list shows. Both filters live in the URL's query
// string (/?status=applied&minScore=60), so a filtered view survives a reload
// and can be bookmarked. null means "not filtered by this".
export type Filters = {
  status: PipelineStatus | null;
  minScore: number | null;
};

// The query string the way Next hands it to a page. A name used twice in the
// URL (?status=a&status=b) arrives as an array.
type Query = Record<string, string | string[] | undefined>;

// Reads the filters from the query string. Anyone can type anything in the
// address bar, so a value that makes no sense means "no filter", never an
// error. Each filter is read on its own: a bad one doesn't drop a good one.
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
  // Scores run from 0 to 100, so a minimum of 0 filters nothing.
  return minScore >= 1 && minScore <= 100 ? minScore : null;
}

// The address of the list with these filters. Only a filter in use gets into
// the query string, so there is one address for each view.
export function filtersHref({ status, minScore }: Filters): string {
  const query = new URLSearchParams();
  if (status) query.set('status', status);
  if (minScore) query.set('minScore', String(minScore));
  const search = query.toString();
  return search ? `/?${search}` : '/';
}
