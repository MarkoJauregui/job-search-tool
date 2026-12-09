import {
  hasExcludedTitle,
  passesLocationFilter,
  passesPrefilter,
  passesSeniorityFilter,
  passesTitleFilter,
} from './prefilter.js';

describe('passesTitleFilter', () => {
  it.each([
    'Full-Stack Engineer',
    'Fullstack Engineer, AI Observability',
    'Software Engineer - Auth',
    'Backend Engineer, MTA',
    'Product Engineer - Feature Flags',
    'Applied AI Engineer',
    'Forward Deployed Engineer - Software Engineer - Argentina',
  ])('keeps %s', (title) => {
    expect(passesTitleFilter(title)).toBe(true);
  });

  // Real Get on Board titles: Spanish, or cut off by the API.
  it.each([
    'Desarrollador/a Frontend',
    'Desarrollador Back-end Java / Quarkus / Kafka',
    'WordPress Content Publishing Specialist / Junior Front-end D',
    'Forward Deployed Engineer',
  ])('keeps %s (role word alone)', (title) => {
    expect(passesTitleFilter(title)).toBe(true);
  });

  it('still drops a senior title that has a role word', () => {
    expect(passesTitleFilter('Senior Backend Developer')).toBe(false);
  });

  it.each([
    'Account Executive',
    'Developer Relations Engineer',
    'Data Scientist',
  ])('drops %s (no target keyword)', (title) => {
    expect(passesTitleFilter(title)).toBe(false);
  });

  it.each([
    'Software Engineering Manager, Database',
    'Staff Software Engineer',
    'Principal Backend Engineer',
    'Software Engineer Intern',
    'Head of Engineering, Full Stack',
  ])('drops %s (career-ops negative)', (title) => {
    expect(passesTitleFilter(title)).toBe(false);
  });

  it.each([
    'Senior Fullstack Engineer',
    'Sr. Software Engineer',
    'Tech Lead, Full Stack',
  ])('drops %s (too senior for junior / early-mid)', (title) => {
    expect(passesTitleFilter(title)).toBe(false);
  });

  // "Semi Senior" is Get on Board's mid-level, not Senior.
  it.each([
    'Desarrollador Backend Semi Senior',
    'Desarrollador Frontend Semi-Senior',
    'Desarrollador Full Stack Semisenior',
    'Backend Developer SEMI SENIOR',
    'Desarrollador/a Frontend semi senior',
  ])('keeps %s (Semi Senior is mid-level)', (title) => {
    expect(passesTitleFilter(title)).toBe(true);
  });

  it.each([
    'Senior Developer Backend',
    'Sr. Engineer, Full Stack',
    'Semi Senior / Senior Backend Developer',
  ])('still drops %s (Senior outside "Semi Senior")', (title) => {
    expect(passesTitleFilter(title)).toBe(false);
  });

  it('matches whole words for word: and short keywords', () => {
    expect(passesTitleFilter('Software Engineer, Internal Tools')).toBe(true);
    expect(passesTitleFilter('Software Engineer, Leading Platform')).toBe(true);
  });

  it('ignores case', () => {
    expect(passesTitleFilter('FULL STACK DEVELOPER')).toBe(true);
    expect(passesTitleFilter('senior full stack developer')).toBe(false);
  });
});

// Real Get on Board titles with no target role word: the change lets them
// past the Senior rule, but they still fail the title filter (no new keywords).
describe('hasExcludedTitle', () => {
  it.each([
    'Desarrollador Semi Senior Vue y C# (.NET)',
    'Desarrollador Semi Senior · Automatizaciones e Integraciones',
  ])('does not exclude %s', (title) => {
    expect(hasExcludedTitle(title)).toBe(false);
    expect(passesTitleFilter(title)).toBe(false);
  });

  it.each(['Senior .NET Engineer', 'Senior Developer', 'Sr. Engineer'])(
    'excludes %s',
    (title) => {
      expect(hasExcludedTitle(title)).toBe(true);
    },
  );
});

describe('passesSeniorityFilter', () => {
  it('drops a posting its source labels expert', () => {
    expect(passesSeniorityFilter('expert')).toBe(false);
  });

  // Claude judges these: seniorityFit and gaps say if it's a stretch.
  it.each(['no_experience', 'junior', 'semi_senior', 'senior'])(
    'keeps a posting its source labels %s',
    (level) => {
      expect(passesSeniorityFilter(level)).toBe(true);
    },
  );

  // Ashby has no seniority field.
  it('keeps a posting with no level', () => {
    expect(passesSeniorityFilter(null)).toBe(true);
  });

  it('keeps a level it has never seen, so a new value is not dropped unseen', () => {
    expect(passesSeniorityFilter('associate')).toBe(true);
  });

  it('ignores case and spaces around the level', () => {
    expect(passesSeniorityFilter(' Expert ')).toBe(false);
  });
});

describe('passesPrefilter', () => {
  const posting = {
    title: 'Full-Stack Developer',
    locations: ['Remote'],
    workplaceType: 'Remote',
    seniority: 'semi_senior',
    description: 'Build things with TypeScript.',
  };

  it('keeps a posting that passes the title, seniority and location checks', () => {
    expect(passesPrefilter(posting)).toBe(true);
  });

  it('keeps a senior-level posting whose title does not say Senior', () => {
    expect(passesPrefilter({ ...posting, seniority: 'senior' })).toBe(true);
  });

  it('drops an expert-level posting whose title does not say so', () => {
    expect(passesPrefilter({ ...posting, seniority: 'expert' })).toBe(false);
  });

  it('drops a posting that fails the title or the location check', () => {
    expect(passesPrefilter({ ...posting, title: 'Account Executive' })).toBe(
      false,
    );
    expect(passesPrefilter({ ...posting, locations: ['Chile'] })).toBe(false);
  });

  it.each([null, '', '  \n'])(
    'drops a posting whose description is %j, since Claude would have nothing to read',
    (description) => {
      expect(passesPrefilter({ ...posting, description })).toBe(false);
    },
  );
});

describe('passesLocationFilter', () => {
  const remote = (locations: string[]) => ({
    locations,
    workplaceType: 'Remote',
  });

  it.each([
    ['Remote, Global'],
    ['Americas'],
    ['Remote, AMER'],
    ['Latin America'],
    ['LATAM'],
    ['South America'],
    ['Worldwide'],
    ['Argentina'],
  ])('keeps a remote job in %s', (location) => {
    expect(passesLocationFilter(remote([location]))).toBe(true);
  });

  it('keeps a remote job if any one of its locations qualifies', () => {
    expect(passesLocationFilter(remote(['Europe', 'Americas']))).toBe(true);
  });

  it.each([
    [['United States & Canada']],
    [['Remote - US']],
    [['Europe']],
    [['Mexico']],
    // "NAMER" is North America. Only the whole word AMER counts.
    [['NAMER']],
  ])('drops a remote job limited to %j', (locations) => {
    expect(passesLocationFilter(remote(locations))).toBe(false);
  });

  it('keeps a bare "Remote" with no country named', () => {
    expect(passesLocationFilter(remote(['Remote']))).toBe(true);
  });

  it('drops a bare "Remote" listed next to specific countries', () => {
    // ElevenLabs lists "Remote" alongside the countries it hires in.
    expect(
      passesLocationFilter(remote(['Remote', 'Europe', 'United States'])),
    ).toBe(false);
  });

  it('keeps on-site or hybrid jobs only in Argentina', () => {
    expect(
      passesLocationFilter({
        locations: ['Buenos Aires, Argentina'],
        workplaceType: 'OnSite',
      }),
    ).toBe(true);
    expect(
      passesLocationFilter({
        locations: ['Americas'],
        workplaceType: 'Hybrid',
      }),
    ).toBe(false);
    expect(
      passesLocationFilter({
        locations: ['San Francisco, CA'],
        workplaceType: 'OnSite',
      }),
    ).toBe(false);
  });

  it('keeps a job in Argentina with no workplace type', () => {
    // ElevenLabs' Argentina role has no workplaceType set.
    expect(
      passesLocationFilter({ locations: ['Argentina'], workplaceType: null }),
    ).toBe(true);
  });

  it('keeps a job with no location data, so Claude can judge it', () => {
    expect(passesLocationFilter({ locations: [], workplaceType: null })).toBe(
      true,
    );
  });
});
