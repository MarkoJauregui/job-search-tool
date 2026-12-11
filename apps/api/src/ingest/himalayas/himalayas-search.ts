// What to ask Himalayas' search for. Each query is fetched page by page and
// the results are merged; they overlap a lot, and `q` also matches job text.
export const HIMALAYAS_QUERIES: readonly string[] = [
  'software engineer',
  'developer',
  'full stack',
  'backend',
  'frontend',
];

// Also returns worldwide jobs, which are open to Argentina too.
export const HIMALAYAS_COUNTRY = 'Argentina';

// Others: Senior, Manager, Director, Executive.
export const HIMALAYAS_SENIORITY: readonly string[] = [
  'Entry-level',
  'Mid-level',
];
