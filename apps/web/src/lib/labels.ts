import type { PipelineStatus, SeniorityFit } from './api-values';

export const FIT_LABELS: Record<SeniorityFit, string> = {
  good: 'Good fit',
  stretch: 'Stretch',
  too_senior: 'Too senior',
  too_junior: 'Too junior',
  unclear: 'Unclear',
};

export const STATUS_LABELS: Record<PipelineStatus, string> = {
  found: 'Found',
  shortlisted: 'Shortlisted',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

// An unlisted source shows up under the API's own name.
const SOURCE_LABELS: Record<string, string> = {
  ashby: 'Ashby',
  getonboard: 'Get on Board',
  himalayas: 'Himalayas',
};

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

// Get on Board's levels. Ashby has no such field.
const SENIORITY_LABELS: Record<string, string> = {
  no_experience: 'No experience',
  junior: 'Junior',
  semi_senior: 'Semi-senior',
  senior: 'Senior',
  expert: 'Expert',
};

export function seniorityLabel(seniority: string | null): string {
  if (!seniority) return 'Not listed';
  return SENIORITY_LABELS[seniority] ?? seniority;
}

export const APP_NAME = 'Job search';
export const NOT_FOUND_TITLE = `Not found · ${APP_NAME}`;

// Get on Board already writes "Remote (Brazil, Argentina)"; Ashby sends
// "Americas" and "Remote" apart.
export function placeLabel({
  location,
  workplaceType,
}: {
  location: string | null;
  workplaceType: string | null;
}): string {
  const workplace = workplaceType === 'OnSite' ? 'On-site' : workplaceType;

  if (!location) return workplace ?? 'Not listed';
  const alreadySaysIt =
    workplace !== null &&
    location.toLowerCase().includes(workplace.toLowerCase());
  if (!workplace || alreadySaysIt) return location;
  return `${workplace} (${location})`;
}
