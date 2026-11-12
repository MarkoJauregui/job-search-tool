import { fromDateColumn, toDateColumn, todayIn } from './calendar-date.js';

describe('todayIn', () => {
  const buenosAires = 'America/Argentina/Buenos_Aires';

  it('gives the local day, even when UTC is already on the next one', () => {
    // 22:30 on Nov 12 in Buenos Aires (UTC-3).
    const now = new Date('2026-11-13T01:30:00Z');
    expect(todayIn(buenosAires, now)).toBe('2026-11-12');
  });

  it('moves to the next day at local midnight', () => {
    const now = new Date('2026-11-13T03:00:00Z');
    expect(todayIn(buenosAires, now)).toBe('2026-11-13');
  });

  it('pads single-digit months and days', () => {
    const now = new Date('2027-01-05T15:00:00Z');
    expect(todayIn(buenosAires, now)).toBe('2027-01-05');
  });
});

describe('toDateColumn and fromDateColumn', () => {
  it('stores a day as midnight UTC, which is what Prisma wants for DATE', () => {
    expect(toDateColumn('2026-11-04').toISOString()).toBe(
      '2026-11-04T00:00:00.000Z',
    );
  });

  it('reads a DATE column back as the same day', () => {
    expect(fromDateColumn(toDateColumn('2026-11-04'))).toBe('2026-11-04');
  });
});
