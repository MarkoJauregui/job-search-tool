import type { JobPosting } from '../generated/prisma/client.js';
import {
  HOME_KEYWORDS,
  REMOTE_REGION_KEYWORDS,
  SENIORITY_NEGATIVE_LEVELS,
  TITLE_NEGATIVE,
  TITLE_POSITIVE,
} from './prefilter-rules.js';

// Cheap checks that run before a posting is worth paying Claude to score.
// They only drop what's clearly not a fit. Claude makes the real call.

export type PrefilterFields = Pick<
  JobPosting,
  'title' | 'locations' | 'workplaceType' | 'seniority' | 'description'
>;
export type LocationFields = Pick<JobPosting, 'locations' | 'workplaceType'>;

type Matcher = (text: string) => boolean;

const WORD_PREFIX = 'word:';
// Letters (any language), combining marks, digits and underscore. Anything
// else, like a space, "-", "." or ",", counts as a word boundary.
const WORD_CHAR = String.raw`[\p{L}\p{M}\p{N}_]`;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compileKeyword(keyword: string): Matcher {
  const lower = keyword.toLowerCase();
  let wholeWord: string | null = null;
  if (lower.startsWith(WORD_PREFIX))
    wholeWord = lower.slice(WORD_PREFIX.length);
  // Short acronyms like "AI" or "Sr" would match inside other words.
  else if (/^[a-z]{2,3}$/.test(lower)) wholeWord = lower;

  if (wholeWord === null) return (text) => text.toLowerCase().includes(lower);

  const pattern = new RegExp(
    `(?<!${WORD_CHAR})${escapeRegExp(wholeWord)}(?!${WORD_CHAR})`,
    'u',
  );
  return (text) => pattern.test(text.toLowerCase());
}

function matchesAny(keywords: readonly string[]): Matcher {
  const matchers = keywords.map(compileKeyword);
  return (text) => matchers.some((matches) => matches(text));
}

const hasPositiveTitle = matchesAny(TITLE_POSITIVE);
const hasNegativeTitle = matchesAny(TITLE_NEGATIVE);
const isRemoteRegion = matchesAny(REMOTE_REGION_KEYWORDS);
const isHome = matchesAny(HOME_KEYWORDS);
const tooSeniorLevels = new Set(SENIORITY_NEGATIVE_LEVELS);

export function passesTitleFilter(title: string): boolean {
  return hasPositiveTitle(title) && !hasNegativeTitle(title);
}

// The level the source itself gives the job. Exact match, not a keyword:
// "senior" must not catch "semi_senior". No level, or one we've never seen,
// passes, and Claude judges it.
export function passesSeniorityFilter(seniority: string | null): boolean {
  if (seniority === null) return true;
  return !tooSeniorLevels.has(seniority.trim().toLowerCase());
}

export function passesLocationFilter({
  locations,
  workplaceType,
}: LocationFields): boolean {
  // In Argentina, on-site and hybrid are fine too.
  if (locations.some(isHome)) return true;
  if (workplaceType === 'OnSite' || workplaceType === 'Hybrid') return false;
  if (locations.some(isRemoteRegion)) return true;
  // Only a bare "Remote", or no location at all: nothing rules Argentina out,
  // so let Claude read the description. "Remote" next to named countries
  // means remote within those countries.
  return locations.every(
    (location) => location.trim().toLowerCase() === 'remote',
  );
}

// A posting added by hand can have a link and no text. Scoring it would pay
// Claude to read "No description provided."
export function hasDescription(description: string | null): boolean {
  return description !== null && description.trim() !== '';
}

export function passesPrefilter(posting: PrefilterFields): boolean {
  return (
    passesTitleFilter(posting.title) &&
    passesSeniorityFilter(posting.seniority) &&
    passesLocationFilter(posting) &&
    hasDescription(posting.description)
  );
}
