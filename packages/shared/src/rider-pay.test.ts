import { describe, expect, it } from 'vitest';
import { indiaHour, isLateNight, riderPay } from './rider-pay';

// A daytime moment: 13 Dec 2026, 2:30 pm India time (09:00 UTC).
const day = new Date('2026-12-13T09:00:00Z');

describe('riderPay', () => {
  it('pays ₹25 up to 3 km', () => {
    expect(riderPay({ tripMeters: 0, at: day }).total).toBe(2500);
    expect(riderPay({ tripMeters: 2400, at: day }).total).toBe(2500);
    expect(riderPay({ tripMeters: 3000, at: day }).total).toBe(2500);
  });

  it('adds ₹5 for each extra km, rounded up', () => {
    expect(riderPay({ tripMeters: 3001, at: day }).total).toBe(3000);
    // Rider-Offer prototype: 3.9 km pays ₹30.
    expect(riderPay({ tripMeters: 3900, at: day })).toEqual({ base: 2500, extraKm: 1, extraKmPay: 500, bonus: 0, total: 3000 });
    // Doc 03: Achrol to NIMS, 8 km = ₹50.
    expect(riderPay({ tripMeters: 8000, at: day }).total).toBe(5000);
  });

  it('pays ₹20 for a second order on the same trip', () => {
    expect(riderPay({ tripMeters: 6000, secondOrder: true, at: day }).total).toBe(2000);
  });

  it('adds ₹10 once for rain or late night', () => {
    expect(riderPay({ tripMeters: 2000, rain: true, at: day }).total).toBe(3500);
    const lateNight = new Date('2026-12-13T18:00:00Z'); // 11:30 pm in India
    expect(riderPay({ tripMeters: 2000, at: lateNight }).total).toBe(3500);
    expect(riderPay({ tripMeters: 2000, rain: true, at: lateNight }).total).toBe(3500);
    expect(riderPay({ tripMeters: 2000, secondOrder: true, rain: true, at: day }).total).toBe(3000);
  });
});

describe('late night (India time)', () => {
  it('reads the hour in India', () => {
    expect(indiaHour(day)).toBe(14);
    expect(indiaHour(new Date('2026-12-13T18:29:00Z'))).toBe(23);
    expect(indiaHour(new Date('2026-12-13T18:30:00Z'))).toBe(0);
  });

  it('is 11 pm to 5 am', () => {
    expect(isLateNight(new Date('2026-12-13T17:29:00Z'))).toBe(false); // 10:59 pm
    expect(isLateNight(new Date('2026-12-13T17:30:00Z'))).toBe(true); // 11:00 pm
    expect(isLateNight(new Date('2026-12-13T23:29:00Z'))).toBe(true); // 4:59 am
    expect(isLateNight(new Date('2026-12-13T23:30:00Z'))).toBe(false); // 5:00 am
  });
});
