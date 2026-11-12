import {
  listPipelineQuerySchema,
  MAX_NOTES_LENGTH,
  postingIdSchema,
  updatePipelineSchema,
} from './pipeline.schema.js';
import { todayIn } from './calendar-date.js';
import { HOME_TIME_ZONE, PIPELINE_STATUSES } from './pipeline-status.js';

describe('updatePipelineSchema', () => {
  it.each(PIPELINE_STATUSES)('accepts the status %s', (status) => {
    expect(updatePipelineSchema.parse({ status })).toEqual({ status });
  });

  it('rejects a status that is not in the pipeline', () => {
    expect(updatePipelineSchema.safeParse({ status: 'hired' }).success).toBe(
      false,
    );
  });

  it('accepts notes on their own', () => {
    expect(
      updatePipelineSchema.parse({ notes: 'Ask about the stack' }),
    ).toEqual({ notes: 'Ask about the stack' });
  });

  it('trims notes', () => {
    expect(updatePipelineSchema.parse({ notes: '  call Friday \n' })).toEqual({
      notes: 'call Friday',
    });
  });

  it.each(['', '   '])('turns blank notes (%j) into null', (notes) => {
    expect(updatePipelineSchema.parse({ notes })).toEqual({ notes: null });
  });

  it('accepts null notes, which clears them', () => {
    expect(updatePipelineSchema.parse({ notes: null })).toEqual({
      notes: null,
    });
  });

  it('rejects notes longer than the limit', () => {
    const notes = 'x'.repeat(MAX_NOTES_LENGTH + 1);
    expect(updatePipelineSchema.safeParse({ notes }).success).toBe(false);
  });

  it('rejects a body with neither status nor notes', () => {
    const result = updatePipelineSchema.safeParse({});
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      'Send a status, notes, or both',
    );
  });

  it('accepts a status with the day it happened', () => {
    expect(
      updatePipelineSchema.parse({
        status: 'applied',
        changedOn: '2026-11-04',
      }),
    ).toEqual({ status: 'applied', changedOn: '2026-11-04' });
  });

  it('rejects changedOn without a status', () => {
    const result = updatePipelineSchema.safeParse({
      notes: 'x',
      changedOn: '2026-11-04',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ['changedOn'],
      message: 'changedOn only makes sense together with a status',
    });
  });

  it.each([
    '2026-02-30', // not a real day
    '2026-11-04T12:00:00Z', // a time, not a day
    '04/11/2026',
    '',
  ])('rejects changedOn %j', (changedOn) => {
    expect(
      updatePipelineSchema.safeParse({ status: 'applied', changedOn }).success,
    ).toBe(false);
  });

  it('rejects a changedOn in the future', () => {
    const result = updatePipelineSchema.safeParse({
      status: 'applied',
      changedOn: '2999-01-01',
    });
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['changedOn'],
        message: "Can't be in the future",
      }),
    ]);
  });

  it('accepts today as changedOn', () => {
    const today = todayIn(HOME_TIME_ZONE);
    expect(
      updatePipelineSchema.parse({ status: 'applied', changedOn: today }),
    ).toEqual({ status: 'applied', changedOn: today });
  });

  it('gives a malformed changedOn one error, not two', () => {
    const result = updatePipelineSchema.safeParse({
      status: 'applied',
      changedOn: 'Nov 11',
    });
    expect(result.error?.issues).toHaveLength(1);
  });

  it('rejects fields it does not know', () => {
    expect(
      updatePipelineSchema.safeParse({ status: 'applied', score: 99 }).success,
    ).toBe(false);
  });
});

describe('postingIdSchema', () => {
  it('turns the URL text into a number', () => {
    expect(postingIdSchema.parse('42')).toBe(42);
  });

  it.each(['abc', '0', '-1', '1.5', '', '99999999999'])('rejects %j', (id) => {
    expect(postingIdSchema.safeParse(id).success).toBe(false);
  });
});

describe('listPipelineQuerySchema', () => {
  it('accepts no filter', () => {
    expect(listPipelineQuerySchema.parse({})).toEqual({});
  });

  it('accepts a status filter', () => {
    expect(listPipelineQuerySchema.parse({ status: 'applied' })).toEqual({
      status: 'applied',
    });
  });

  it('rejects an unknown status', () => {
    expect(listPipelineQuerySchema.safeParse({ status: 'nope' }).success).toBe(
      false,
    );
  });

  it('rejects a filter it does not know', () => {
    expect(listPipelineQuerySchema.safeParse({ company: 'x' }).success).toBe(
      false,
    );
  });
});
