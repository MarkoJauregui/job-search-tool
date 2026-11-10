import { parseScoreOutput, ScoreOutputError } from './score-output.js';

const valid = {
  score: 78,
  seniorityFit: 'good',
  reasons: ['TypeScript and Postgres across the stack', 'Remote worldwide'],
  gaps: ['Go'],
  frameworks: ['React', 'Next.js', 'PostgreSQL', 'Go'],
};

const text = (value: unknown) => JSON.stringify(value);

describe('parseScoreOutput', () => {
  it('returns the parsed score when the output is valid', () => {
    expect(parseScoreOutput(text(valid))).toEqual(valid);
  });

  it('accepts empty gaps and frameworks', () => {
    const output = { ...valid, gaps: [], frameworks: [] };
    expect(parseScoreOutput(text(output))).toEqual(output);
  });

  it('rejects text that is not JSON', () => {
    expect(() => parseScoreOutput('Sure! Here is the score: 78')).toThrow(
      ScoreOutputError,
    );
  });

  // Each case names the field so the error is easy to trace.
  it.each([
    ['a score above 100', { ...valid, score: 120 }, 'score'],
    ['a negative score', { ...valid, score: -5 }, 'score'],
    ['a fractional score', { ...valid, score: 72.5 }, 'score'],
    ['a score sent as a string', { ...valid, score: '78' }, 'score'],
    [
      'an unknown seniority fit',
      { ...valid, seniorityFit: 'meh' },
      'seniorityFit',
    ],
    ['no reasons', { ...valid, reasons: [] }, 'reasons'],
    ['an empty reason', { ...valid, reasons: [''] }, 'reasons.0'],
    ['a missing field', { ...valid, frameworks: undefined }, 'frameworks'],
    ['an unexpected field', { ...valid, salary: 'USD 5k' }, 'salary'],
  ])('rejects %s', (_label, output, field) => {
    expect(() => parseScoreOutput(text(output))).toThrow(ScoreOutputError);
    expect(() => parseScoreOutput(text(output))).toThrow(field);
  });
});
