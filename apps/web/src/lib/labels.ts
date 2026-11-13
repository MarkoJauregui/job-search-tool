import type { PipelineStatus, SeniorityFit } from './scored-postings';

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
