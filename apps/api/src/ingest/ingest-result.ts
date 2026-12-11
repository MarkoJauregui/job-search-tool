// Every source reports this shape, so `pnpm ingest` can show them in one table.
export interface IngestResult {
  // Same value as JobPosting.source.
  source: string;
  // Ashby: the company's board. Get on Board: the job category.
  board: string;
  // Postings saved, new or already known.
  jobs: number;
  created: number;
  updated: number;
  // Failed validation and weren't saved. Each is logged as a warning.
  skipped: number;
  // Saved postings deleted because they expired. Only Himalayas reports it.
  removed?: number;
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
