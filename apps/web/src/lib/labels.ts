import type { PipelineStatus, SeniorityFit } from './api-values';

// The words the page shows for the values the API stores. Record<...> makes
// TypeScript complain here when a value is added to either list.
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

// The sites the postings come from. A source added to the API shows up as
// the API names it until it gets a line here.
const SOURCE_LABELS: Record<string, string> = {
  ashby: 'Ashby',
  getonboard: 'Get on Board',
};

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

// The levels Get on Board gives its jobs. Ashby has no such field, so its
// postings come with none.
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

// The app's name, at the end of every tab title.
export const APP_NAME = 'Job search';
// The tab title of the not-found page.
export const NOT_FOUND_TITLE = `Not found · ${APP_NAME}`;

// Where the job is, in one line. Sources differ: Get on Board already writes
// "Remote (Brazil, Argentina)", Ashby sends "Americas" and "Remote" apart.
export function placeLabel({
  location,
  workplaceType,
}: {
  location: string | null;
  workplaceType: string | null;
}): string {
  // The API stores Remote, Hybrid or OnSite.
  const workplace = workplaceType === 'OnSite' ? 'On-site' : workplaceType;

  if (!location) return workplace ?? 'Not listed';
  const alreadySaysIt =
    workplace !== null &&
    location.toLowerCase().includes(workplace.toLowerCase());
  if (!workplace || alreadySaysIt) return location;
  return `${workplace} (${location})`;
}
