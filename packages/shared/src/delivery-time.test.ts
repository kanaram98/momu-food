import { describe, expect, it } from 'vitest';
import { estimateDelivery, formatEstimate, travelMinutes } from './delivery-time';

describe('travelMinutes', () => {
  it('takes 3 minutes per km at 20 km/h, rounded up', () => {
    expect(travelMinutes(3000)).toBe(9);
    expect(travelMinutes(3100)).toBe(10);
    expect(travelMinutes(0)).toBe(0);
  });
});

describe('estimateDelivery', () => {
  it('adds cooking, travel and busy time and shows a 10-minute range', () => {
    // 20 cooking + 9 travel = 29 -> 30-40
    expect(estimateDelivery({ prepMin: 20, roadMeters: 3000 })).toEqual({ minMin: 30, maxMin: 40 });
    // + 20 busy = 49 -> 50-60
    expect(estimateDelivery({ prepMin: 20, roadMeters: 3000, busyExtraMin: 20 })).toEqual({ minMin: 50, maxMin: 60 });
  });

  it('never shows less than 10 minutes', () => {
    expect(estimateDelivery({ prepMin: 2, roadMeters: 100 })).toEqual({ minMin: 10, maxMin: 20 });
  });

  it('formats as "30–40 min"', () => {
    expect(formatEstimate({ minMin: 30, maxMin: 40 })).toBe('30–40 min');
  });
});
