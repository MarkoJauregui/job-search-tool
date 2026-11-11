import type { PostingInput } from '../../postings/postings.service.js';
import { htmlToText } from '../html-to-text.js';
import type { GetOnBoardJob } from './getonboard.schema.js';

export const GETONBOARD_SOURCE = 'getonboard';

type Attributes = GetOnBoardJob['attributes'];

// Jobs with an office are only kept if the office is here. The client asks
// for English names (lang=en), so this is how the API spells it.
const HOME_COUNTRY = 'Argentina';

// Get on Board's values, stored the way Ashby sends them (Remote, Hybrid,
// OnSite), so the scoring pre-filter reads one vocabulary.
const WORKPLACE_TYPES = new Map([
  ['fully_remote', 'Remote'],
  // Remote, but only from the listed countries.
  ['remote_local', 'Remote'],
  ['hybrid', 'Hybrid'],
  ['no_remote', 'OnSite'],
]);

export function mapGetOnBoardJobs(jobs: GetOnBoardJob[]): PostingInput[] {
  return (
    jobs
      // Most of the board is hybrid work in Santiago. Keep the remote jobs
      // and the ones based in Argentina. Whether a remote job is open to
      // Argentina is the scoring pre-filter's call, from `locations`.
      .filter(
        ({ attributes }) => attributes.remote || isBasedAtHome(attributes),
      )
      .map(({ id, attributes, links }) => {
        const locations = allLocations(attributes);
        return {
          source: GETONBOARD_SOURCE,
          externalId: id,
          company: attributes.company.data.attributes.name,
          title: attributes.title,
          location: primaryLocation(attributes, locations),
          locations,
          workplaceType: workplaceType(attributes),
          seniority: attributes.seniority?.data?.attributes.locale_key ?? null,
          url: links.public_url,
          description: buildDescription(attributes),
          postedAt:
            attributes.published_at == null
              ? null
              : new Date(attributes.published_at * 1000),
        };
      })
  );
}

function isBasedAtHome(attributes: Attributes): boolean {
  return (
    (attributes.countries ?? []).includes(HOME_COUNTRY) ||
    (attributes.location_cities?.data ?? []).some(
      (city) => city.attributes.country === HOME_COUNTRY,
    )
  );
}

function workplaceType(attributes: Attributes): string | null {
  const known = WORKPLACE_TYPES.get(attributes.remote_modality ?? '');
  if (known) return known;
  return attributes.remote ? 'Remote' : null;
}

// Where the job can be done from, for the location pre-filter.
function allLocations(attributes: Attributes): string[] {
  if (attributes.remote) {
    // Countries, then regions like "South America". With neither, the job
    // has no limits, and a bare "Remote" says so.
    const openTo = unique([
      ...relationNames(attributes.location_tenants),
      ...relationNames(attributes.location_regions),
    ]);
    return openTo.length > 0 ? openTo : ['Remote'];
  }

  const cities = attributes.location_cities?.data ?? [];
  const countriesWithCity = new Set(
    cities.map((city) => city.attributes.country?.trim()),
  );
  return unique([
    ...cities.map(({ attributes: city }) =>
      [city.name, city.country]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join(', '),
    ),
    // A country the job lists without naming a city in it.
    ...(attributes.countries ?? []).filter(
      (country) => !countriesWithCity.has(country.trim()),
    ),
  ]);
}

// One line for display.
function primaryLocation(
  attributes: Attributes,
  locations: string[],
): string | null {
  if (!attributes.remote) return locations[0] ?? null;
  const unlimited = locations.length === 1 && locations[0] === 'Remote';
  return unlimited ? 'Remote' : `Remote (${locations.join(', ')})`;
}

function relationNames(relation: Attributes['location_tenants']): string[] {
  return (relation?.data ?? []).map((item) => item.attributes.name);
}

// Trimmed, without blanks or repeats, in the original order.
function unique(names: string[]): string[] {
  return [...new Set(names.map((name) => name.trim()).filter(Boolean))];
}

// The posting as plain text, in the order the site shows it. Plain text, not
// HTML: fewer tokens for Claude and nothing to sanitize.
function buildDescription(attributes: Attributes): string | null {
  const parts = [
    seniorityAndSalary(attributes),
    // About the company and the project. The API has no heading for it.
    section(null, attributes.projects),
    section(attributes.functions_headline, attributes.functions),
    section(attributes.description_headline, attributes.description),
    section(attributes.desirable_headline, attributes.desirable),
    section(attributes.benefits_headline, attributes.benefits),
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join('\n\n') : null;
}

// Seniority and salary are separate fields in the API, and titles often leave
// the level out. They go at the top of the description, where Claude reads
// them when it scores the posting. The seniority key is also stored in its own
// column, for the scoring pre-filter. Salary has no column yet.
function seniorityAndSalary(attributes: Attributes): string | null {
  const lines: string[] = [];
  const seniority = attributes.seniority?.data?.attributes.name.trim();
  if (seniority) lines.push(`Seniority: ${seniority}`);

  const { min_salary: min, max_salary: max } = attributes;
  if (min != null && max != null) {
    const range = min === max ? `${min}` : `${min}-${max}`;
    lines.push(`Salary: ${range} USD/month`);
  }
  return lines.length > 0 ? lines.join('\n') : null;
}

function section(
  headline: string | null | undefined,
  html: string | null | undefined,
): string | null {
  const text = htmlToText(html ?? '');
  // A heading with nothing under it says nothing.
  if (!text) return null;
  const heading = htmlToText(headline ?? '');
  return heading ? `${heading}\n${text}` : text;
}
