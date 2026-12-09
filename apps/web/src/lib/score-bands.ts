// Mirrors the bands in scoring-prompt.ts in apps/api.
// Imports nothing, so the browser can use it too.
export const SCORE_BANDS = [
  { band: 'strong', from: 80 },
  { band: 'good', from: 60 },
  { band: 'stretch', from: 40 },
  { band: 'poor', from: 0 },
] as const;

export type ScoreBand = (typeof SCORE_BANDS)[number]['band'];

export function scoreBand(score: number): ScoreBand {
  // A band always matches; the fallback is only for TypeScript.
  return SCORE_BANDS.find(({ from }) => score >= from)?.band ?? 'poor';
}
