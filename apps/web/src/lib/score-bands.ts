// The scoring prompt's bands (scoring-prompt.ts in apps/api), best first:
// 80 and up is a strong fit, 60 a good fit with a gap or two, 40 a stretch,
// and below that a poor fit. The score boxes are shaded by band, and the
// minimum score filter offers where each band starts.
//
// This file imports nothing, so anything can use it, in the browser too.
export const SCORE_BANDS = [
  { band: 'strong', from: 80 },
  { band: 'good', from: 60 },
  { band: 'stretch', from: 40 },
  { band: 'poor', from: 0 },
] as const;

export type ScoreBand = (typeof SCORE_BANDS)[number]['band'];

export function scoreBand(score: number): ScoreBand {
  // Scores run from 0, so a band always matches. The fallback is only there
  // because TypeScript can't know that.
  return SCORE_BANDS.find(({ from }) => score >= from)?.band ?? 'poor';
}
