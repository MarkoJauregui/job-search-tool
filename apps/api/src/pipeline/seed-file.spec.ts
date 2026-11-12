import { parseSeedFile } from './seed-file.js';

const existing = {
  source: 'ashby',
  externalId: 'abc-123',
  appliedOn: '2026-11-11',
};
const manual = {
  company: 'Acme',
  title: 'Full Stack Developer',
  url: 'https://jobs.example.com/acme/full-stack',
  appliedOn: '2026-11-04',
};

const parse = (file: unknown) => parseSeedFile(JSON.stringify(file));

describe('parseSeedFile', () => {
  it('reads applications to postings already in the database', () => {
    expect(parse({ existing: [existing] })).toEqual({
      existing: [existing],
      manual: [],
    });
  });

  it('reads postings to add by hand, with empty defaults for what is left out', () => {
    expect(parse({ manual: [manual] })).toEqual({
      existing: [],
      manual: [{ ...manual, locations: [] }],
    });
  });

  it('keeps the optional fields of a manual posting', () => {
    const full = {
      ...manual,
      location: 'Remote, Argentina',
      locations: ['Argentina'],
      workplaceType: 'Remote',
      notes: 'Via a recruiter',
    };

    expect(parse({ manual: [full] }).manual).toEqual([full]);
  });

  it('says so when the file is not JSON', () => {
    expect(() => parseSeedFile('{ existing: ')).toThrow(/not valid JSON/);
  });

  it('points at the entry and field that is wrong', () => {
    const file = { existing: [existing, { ...existing, appliedOn: 'Nov 11' }] };

    expect(() => parse(file)).toThrow(/existing\.1\.appliedOn: /);
  });

  it('rejects an application dated in the future', () => {
    const file = { existing: [{ ...existing, appliedOn: '2999-01-01' }] };

    expect(() => parse(file)).toThrow(
      /existing\.0\.appliedOn: Can't be in the future/,
    );
  });

  it('rejects a manual posting with no company', () => {
    const { company: _company, ...noCompany } = manual;

    expect(() => parse({ manual: [noCompany] })).toThrow(
      /manual\.0\.company: /,
    );
  });

  it('rejects a link that is not http or https', () => {
    const file = { manual: [{ ...manual, url: 'javascript:alert(1)' }] };

    expect(() => parse(file)).toThrow(/manual\.0\.url: /);
  });

  it('rejects a workplace type the pre-filter does not know', () => {
    const file = { manual: [{ ...manual, workplaceType: 'remote' }] };

    expect(() => parse(file)).toThrow(/manual\.0\.workplaceType: /);
  });

  it('rejects a misspelled field instead of ignoring it', () => {
    const file = { existing: [{ ...existing, appliedAt: '2026-11-11' }] };

    expect(() => parse(file)).toThrow(/existing\.0/);
  });
});
