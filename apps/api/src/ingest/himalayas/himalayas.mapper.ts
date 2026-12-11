import type { PostingInput } from '../../postings/postings.service.js';
import { htmlToText } from '../html-to-text.js';
import type { HimalayasJob } from './himalayas.schema.js';

export const HIMALAYAS_SOURCE = 'himalayas';

const HOME_COUNTRY = 'Argentina';
// Lists this long or shorter are shown whole in `location`.
const MAX_NAMED_COUNTRIES = 3;

const SALARY_UNITS = new Map([
  ['annual', 'year'],
  ['monthly', 'month'],
  ['fortnightly', 'fortnight'],
  ['weekly', 'week'],
  ['hourly', 'hour'],
]);

// `now` is passed in so tests don't depend on today's date.
export function mapHimalayasJobs(
  jobs: HimalayasJob[],
  now: Date,
): PostingInput[] {
  return jobs
    .filter((job) => !hasExpired(job, now))
    .map((job) => {
      const locations = allLocations(job);
      return {
        source: HIMALAYAS_SOURCE,
        externalId: job.guid,
        company: job.companyName,
        title: job.title,
        location: displayLocation(locations),
        locations,
        // Himalayas only lists remote jobs. Stored the way Ashby sends it.
        workplaceType: 'Remote',
        seniority: levels(job),
        // Their terms: every apply link is the applicationLink, unchanged.
        url: job.applicationLink,
        description: buildDescription(job),
        postedAt: job.pubDate == null ? null : new Date(job.pubDate * 1000),
        // Kept so a later fetch can remove it once it expires.
        expiresAt:
          job.expiryDate == null ? null : new Date(job.expiryDate * 1000),
      };
    });
}

// Their terms ask for expired jobs to be removed.
function hasExpired(job: HimalayasJob, now: Date): boolean {
  return job.expiryDate != null && job.expiryDate * 1000 <= now.getTime();
}

// An empty list means open anywhere. A bare "Remote" is how the pre-filter
// reads that for the other sources.
function allLocations(job: HimalayasJob): string[] {
  const countries = [
    ...new Set(
      (job.locationRestrictions ?? [])
        .map((country) => country.trim())
        .filter(Boolean),
    ),
  ];
  return countries.length > 0 ? countries : ['Remote'];
}

// Jobs can list ~100 countries. The full list stays in `locations` for the
// pre-filter; this is the short form the dashboard shows.
function displayLocation(locations: string[]): string {
  if (locations.length === 1 && locations[0] === 'Remote') return 'Remote';
  if (locations.length <= MAX_NAMED_COUNTRIES) {
    return `Remote (${locations.join(', ')})`;
  }
  const named = locations.includes(HOME_COUNTRY) ? HOME_COUNTRY : locations[0];
  return `Remote (${named} +${locations.length - 1} more)`;
}

function levels(job: HimalayasJob): string | null {
  const list = (job.seniority ?? [])
    .map((level) => level.trim())
    .filter(Boolean);
  return list.length > 0 ? list.join(', ') : null;
}

// Plain text, not HTML: fewer tokens for Claude and nothing to sanitize. The
// level and salary go on top, where Claude reads them when scoring.
function buildDescription(job: HimalayasJob): string | null {
  const text = htmlToText(job.description ?? '');
  // Level and salary alone aren't worth paying Claude for. Null makes the
  // pre-filter drop the posting.
  if (!text) return null;

  const header: string[] = [];
  const seniority = levels(job);
  if (seniority) header.push(`Seniority: ${seniority}`);
  const salary = salaryLine(job);
  if (salary) header.push(salary);
  return header.length > 0 ? `${header.join('\n')}\n\n${text}` : text;
}

function salaryLine(job: HimalayasJob): string | null {
  const { minSalary: min, maxSalary: max } = job;
  if (min == null || max == null) return null;
  const range = min === max ? `${min}` : `${min}-${max}`;
  const currency = job.currency ? ` ${job.currency}` : '';
  const unit = SALARY_UNITS.get(job.salaryPeriod ?? '');
  return `Salary: ${range}${currency}${unit ? `/${unit}` : ''}`;
}
