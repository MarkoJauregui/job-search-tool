// One row of the table an ingest command prints. Every source reports the
// same shape, so `pnpm ingest` can show them all in one table.
export interface IngestResult {
  // 'ashby' or 'getonboard': the same value as JobPosting.source.
  source: string;
  // What was fetched. Ashby: the company whose board it is. Get on Board: the
  // job category.
  board: string;
  // Postings saved, new or already known.
  jobs: number;
  created: number;
  updated: number;
  // Jobs the source sent that failed validation and weren't saved. Each one
  // is logged as a warning with the reason.
  skipped: number;
  error?: string;
}

export function failedResult(
  source: string,
  board: string,
  error: unknown,
): IngestResult {
  return {
    source,
    board,
    jobs: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    error: error instanceof Error ? error.message : String(error),
  };
}
