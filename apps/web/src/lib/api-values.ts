// The values the API stores for a score's seniority fit and a pipeline status:
// the same two lists it checks against (score-output.ts and pipeline-status.ts
// in apps/api). A value added there has to be added here too, or the page
// refuses the API's answer.
//
// This file imports nothing on purpose. The status dropdown runs in the
// browser, and everything it imports ships there with it. Keeping these lists
// next to the zod schemas would send all of zod along.
export const SENIORITY_FITS = [
  'good',
  'stretch',
  'too_senior',
  'too_junior',
  'unclear',
] as const;
export const PIPELINE_STATUSES = [
  'found',
  'shortlisted',
  'applied',
  'interview',
  'offer',
  'rejected',
] as const;

export type SeniorityFit = (typeof SENIORITY_FITS)[number];
export type PipelineStatus = (typeof PIPELINE_STATUSES)[number];
