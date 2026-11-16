import { SCORE_BANDS, scoreBand } from './score-bands';

describe('scoreBand', () => {
  it.each([
    [100, 'strong'],
    [80, 'strong'],
    [79, 'good'],
    [60, 'good'],
    [59, 'stretch'],
    [40, 'stretch'],
    [39, 'poor'],
    [0, 'poor'],
  ])('puts %d in the %s band', (score, band) => {
    expect(scoreBand(score)).toBe(band);
  });
});

describe('SCORE_BANDS', () => {
  it('starts each band where the scoring prompt does, best first', () => {
    expect(SCORE_BANDS.map(({ band, from }) => [band, from])).toEqual([
      ['strong', 80],
      ['good', 60],
      ['stretch', 40],
      ['poor', 0],
    ]);
  });
});
