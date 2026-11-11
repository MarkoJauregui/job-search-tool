// Pre-filter rules, applied before any posting is sent to Claude.
//
// Keyword syntax, case-insensitive:
//   "Full Stack"   matches anywhere in the text
//   "word:Senior"  matches the whole word only ("Senior", not "Seniority")
//   2-3 letter keywords like "AI" or "Sr" always match whole words only

// Copied from career-ops portals.yml `title_filter`, Nov 10. Data only.
const CAREER_OPS_TITLE_POSITIVE = [
  'Full Stack',
  'React',
  'Next.js',
  'Frontend Developer',
  'Front-End Developer',
  'Full Stack Developer',
  'Full-Stack Developer',
  'Software Developer',
  'Full-Stack',
  'Fullstack',
  'Software Engineer',
  'Product Engineer',
  'Backend Engineer',
  'Back-end Engineer',
  'Frontend Engineer',
  'Front-end Engineer',
  'AI Engineer',
  'AI Application',
  'Applied AI',
  'LLM Engineer',
  'TypeScript',
  'Blockchain Engineer',
  'Solidity',
];

const CAREER_OPS_TITLE_NEGATIVE = [
  'word:Intern',
  'word:Interns',
  'Internship',
  'Engineering Manager',
  'Director',
  'VP of',
  'Head of',
  'word:Staff',
  'word:Principal',
];

// Not in career-ops. Added because the search is for junior / early-mid roles,
// and these titles say otherwise. Claude still judges seniority for the rest.
const SENIORITY_NEGATIVE = ['word:Senior', 'word:Sr', 'word:Lead'];

// Not in career-ops. Get on Board titles are often in Spanish ("Desarrollador/a
// Frontend") or cut off ("Junior Front-end D"), so these match the role word
// alone. That lets in some roles outside the stack, like "Golang Back-end
// Developer". Claude scores those low, and the seniority column has already
// dropped the senior ones, so the extra cost is small.
const TITLE_POSITIVE_EXTRA = [
  'Frontend',
  'Front-end',
  'Backend',
  'Back-end',
  'Forward Deployed',
];

export const TITLE_POSITIVE: readonly string[] = [
  ...CAREER_OPS_TITLE_POSITIVE,
  ...TITLE_POSITIVE_EXTRA,
];
export const TITLE_NEGATIVE: readonly string[] = [
  ...CAREER_OPS_TITLE_NEGATIVE,
  ...SENIORITY_NEGATIVE,
];

// Levels that are out of range, as stored in JobPosting.seniority. Only Get on
// Board fills that column so far: no_experience, junior, semi_senior, senior
// or expert. Its titles often leave the level out, so the title rules above
// don't catch these. "semi_senior" is mid-level and stays in.
export const SENIORITY_NEGATIVE_LEVELS: readonly string[] = [
  'senior',
  'expert',
];

// A location matching one of these means remote work from Argentina may be
// allowed. Based on career-ops `location_filter.allow`, minus its bare
// "Remote", which also matches "Remote - US". A bare "Remote" is handled in
// prefilter.ts instead. "South America", "word:AMER" and "Anywhere" are added
// because Ashby boards use them.
export const REMOTE_REGION_KEYWORDS: readonly string[] = [
  'Argentina',
  'Latin America',
  'LATAM',
  'South America',
  'Americas',
  'word:AMER',
  'Worldwide',
  'Global',
  'Anywhere',
];

// On-site and hybrid jobs only count if they're here.
export const HOME_KEYWORDS: readonly string[] = ['Argentina', 'Buenos Aires'];
