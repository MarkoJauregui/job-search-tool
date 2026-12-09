// Mirrors score-output.ts and pipeline-status.ts in apps/api. A value added
// there must be added here, or the page refuses the API's answer.
// Imports nothing on purpose: the status dropdown ships this to the browser,
// and living next to the zod schemas would ship zod too.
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
