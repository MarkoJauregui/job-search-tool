// The stages a posting moves through, in order. "rejected" can come after
// any of them. A posting with no pipeline entry counts as "found".
export const PIPELINE_STATUSES = [
  'found',
  'shortlisted',
  'applied',
  'interview',
  'offer',
  'rejected',
] as const;

export type PipelineStatus = (typeof PIPELINE_STATUSES)[number];

// What a posting counts as before it has an entry.
export const STARTING_STATUS: PipelineStatus = 'found';

// "Today" for a status change is my day, not the server's. A server on UTC
// is already on tomorrow at 21:00 in Buenos Aires.
export const HOME_TIME_ZONE = 'America/Argentina/Buenos_Aires';
