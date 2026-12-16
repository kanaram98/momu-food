import { describe, expect, it } from 'vitest';
import { indiaDate, indiaDates, startOfIndiaDay, startOfIndiaMonth, startOfIndiaWeek } from './india-time';

describe('India days and weeks', () => {
  it('starts the day at midnight India time', () => {
    // 15 Dec 02:00 in India is still 14 Dec in UTC.
    expect(startOfIndiaDay(new Date('2026-12-14T20:30:00Z')).toISOString()).toBe(
      '2026-12-14T18:30:00.000Z',
    );
    expect(startOfIndiaDay(new Date('2026-12-15T18:29:59Z')).toISOString()).toBe(
      '2026-12-14T18:30:00.000Z',
    );
    expect(startOfIndiaDay(new Date('2026-12-15T18:30:00Z')).toISOString()).toBe(
      '2026-12-15T18:30:00.000Z',
    );
  });

  it('starts the week on Monday', () => {
    // Tuesday 15 Dec 2026 -> Monday 14 Dec.
    expect(startOfIndiaWeek(new Date('2026-12-15T06:00:00Z')).toISOString()).toBe(
      '2026-12-13T18:30:00.000Z',
    );
    // Sunday 20 Dec, late evening -> still the week of Monday 14 Dec.
    expect(startOfIndiaWeek(new Date('2026-12-20T18:00:00Z')).toISOString()).toBe(
      '2026-12-13T18:30:00.000Z',
    );
    // Monday 21 Dec, just after midnight -> a new week.
    expect(startOfIndiaWeek(new Date('2026-12-20T18:31:00Z')).toISOString()).toBe(
      '2026-12-20T18:30:00.000Z',
    );
  });

  it('names dates in India time', () => {
    expect(indiaDate(new Date('2026-12-14T19:00:00Z'))).toBe('2026-12-15');
    expect(indiaDates(new Date('2026-12-13T18:30:00Z'), new Date('2026-12-15T06:00:00Z'))).toEqual([
      '2026-12-14',
      '2026-12-15',
    ]);
  });

  it('starts the month on the 1st in India time', () => {
    // 1 Jan 2027, 02:00 in India is still 31 Dec in UTC
    expect(startOfIndiaMonth(new Date('2026-12-31T20:30:00Z')).toISOString()).toBe('2026-12-31T18:30:00.000Z');
    expect(startOfIndiaMonth(new Date('2026-12-16T10:00:00Z')).toISOString()).toBe('2026-11-30T18:30:00.000Z');
  });
});
