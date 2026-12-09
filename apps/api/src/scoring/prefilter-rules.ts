// Keywords are case-insensitive substrings. "word:Senior" matches the whole
// word only (not "Seniority"); 2-3 letter keywords like "AI" always do.

// Copied from career-ops portals.yml `title_filter`, Nov 10.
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

// Not in career-ops: the search is for junior / early-mid roles.
const SENIORITY_NEGATIVE = ['word:Senior', 'word:Sr', 'word:Lead'];

// "Semi Senior" is Get on Board's mid-level, so it must not trip word:Senior.
// prefilter.ts cuts it from the title before the negative check.
export const MID_LEVEL_IN_TITLE = /semi[\s-]*senior/gu;

// Not in career-ops. Get on Board titles are often Spanish or cut off, so match
// the role word alone. The off-stack roles this lets in score low; cost is small.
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

// Only Get on Board fills JobPosting.seniority (no_experience, junior,
// semi_senior, senior, expert), and its titles often omit the level. "senior"
// goes to Claude, whose seniorityFit and gaps say if it's a stretch.
export const SENIORITY_NEGATIVE_LEVELS: readonly string[] = ['expert'];

// From career-ops `location_filter.allow`, minus bare "Remote" (it also matches
// "Remote - US"; prefilter.ts handles it). The last few are added for Ashby.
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
