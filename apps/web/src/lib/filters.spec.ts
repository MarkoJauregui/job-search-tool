import { filtersHref, parseFilters, postingHref } from './filters';

describe('parseFilters', () => {
  it('reads the status and the minimum score from the query string', () => {
    expect(parseFilters({ status: 'applied', minScore: '60' })).toEqual({
      status: 'applied',
      minScore: 60,
    });
  });

  it('filters nothing when the query string is empty', () => {
    expect(parseFilters({})).toEqual({ status: null, minScore: null });
  });

  it.each([
    ['a status the pipeline does not have', 'hired'],
    ['a status in the wrong case', 'Applied'],
    ['an empty status', ''],
    ['a status given twice', ['applied', 'found']],
  ])('does not filter by %s', (_what, status) => {
    expect(parseFilters({ status }).status).toBeNull();
  });

  it.each([
    ['words', 'abc'],
    ['an empty value', ''],
    ['a negative number', '-5'],
    ['a number above 100', '101'],
    ['a decimal', '60.5'],
    ['a number written another way', '6e1'],
    ['a number with a space', ' 60'],
    ['a minimum given twice', ['60', '80']],
  ])('does not filter by a minimum score of %s', (_what, minScore) => {
    expect(parseFilters({ minScore }).minScore).toBeNull();
  });

  it.each([1, 100])('takes %d as a minimum score', (minScore) => {
    expect(parseFilters({ minScore: String(minScore) }).minScore).toBe(
      minScore,
    );
  });

  it('reads a minimum of 0 as no filter, since no score is below it', () => {
    expect(parseFilters({ minScore: '0' }).minScore).toBeNull();
  });

  it('keeps a good filter when the other one is bad', () => {
    expect(parseFilters({ status: 'hired', minScore: '60' })).toEqual({
      status: null,
      minScore: 60,
    });
    expect(parseFilters({ status: 'applied', minScore: 'abc' })).toEqual({
      status: 'applied',
      minScore: null,
    });
  });
});

describe('filtersHref', () => {
  it('is the plain page when nothing is filtered', () => {
    expect(filtersHref({ status: null, minScore: null })).toBe('/');
  });

  it('puts only the filters in use in the query string', () => {
    expect(filtersHref({ status: 'applied', minScore: null })).toBe(
      '/?status=applied',
    );
    expect(filtersHref({ status: null, minScore: 60 })).toBe('/?minScore=60');
  });

  it('carries both filters together', () => {
    expect(filtersHref({ status: 'applied', minScore: 60 })).toBe(
      '/?status=applied&minScore=60',
    );
  });
});

describe('postingHref', () => {
  it("is the posting's own page when nothing is filtered", () => {
    expect(postingHref(12, { status: null, minScore: null })).toBe(
      '/postings/12',
    );
  });

  it('carries the filters, so the page can link back to the same view', () => {
    expect(postingHref(12, { status: 'applied', minScore: 60 })).toBe(
      '/postings/12?status=applied&minScore=60',
    );
  });
});
