import type { JobPosting } from '../generated/prisma/client.js';
import {
  HOME_KEYWORDS,
  MID_LEVEL_IN_TITLE,
  REMOTE_REGION_KEYWORDS,
  SENIORITY_NEGATIVE_LEVELS,
  TITLE_NEGATIVE,
  TITLE_POSITIVE,
} from './prefilter-rules.js';

// Only drops clear misfits before paying Claude; Claude makes the real call.

export type PrefilterFields = Pick<
  JobPosting,
  'title' | 'locations' | 'workplaceType' | 'seniority' | 'description'
>;
export type LocationFields = Pick<JobPosting, 'locations' | 'workplaceType'>;

type Matcher = (text: string) => boolean;

const WORD_PREFIX = 'word:';
// Anything else, like a space, "-", "." or ",", is a word boundary.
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

// A negative keyword, like Staff, Intern or Senior. "Semi Senior" is taken out
// first, since it's mid-level.
export function hasExcludedTitle(title: string): boolean {
  return hasNegativeTitle(title.toLowerCase().replace(MID_LEVEL_IN_TITLE, ' '));
}

export function passesTitleFilter(title: string): boolean {
  return hasPositiveTitle(title) && !hasExcludedTitle(title);
}

// Exact match: "senior" must not catch "semi_senior". Unknown levels pass.
export function passesSeniorityFilter(seniority: string | null): boolean {
  if (seniority === null) return true;
  return !tooSeniorLevels.has(seniority.trim().toLowerCase());
}

export function passesLocationFilter({
  locations,
  workplaceType,
}: LocationFields): boolean {
  if (locations.some(isHome)) return true;
  if (workplaceType === 'OnSite' || workplaceType === 'Hybrid') return false;
  if (locations.some(isRemoteRegion)) return true;
  // A bare "Remote" or no location doesn't rule Argentina out. "Remote" next to
  // named countries means within those countries.
  return locations.every(
    (location) => location.trim().toLowerCase() === 'remote',
  );
}

// Hand-added postings can have a link and no text: not worth paying Claude for.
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
