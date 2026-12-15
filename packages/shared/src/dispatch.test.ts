import { describe, expect, it } from 'vitest';
import { areaOf, canTakeCash, rankRiders, type DispatchArea, type DispatchRider } from './dispatch';

const shop = { lat: 27.1781, lng: 75.9549 };
const amityDrop = { lat: 27.1752, lng: 75.9601 };
const areas: DispatchArea[] = [
  { id: 'amity', name: 'Amity side', center: { lat: 27.1764, lng: 75.9568 }, radiusM: 1500 },
  { id: 'achrol', name: 'Achrol market', center: { lat: 27.2012, lng: 75.9768 }, radiusM: 800 },
];
const rider = (id: string, lat: number, lng: number, more: Partial<DispatchRider> = {}): DispatchRider => ({
  id,
  at: { lat, lng },
  headingAreaId: null,
  cashHeldPaise: 0,
  cashLimitPaise: 200_000,
  ...more,
});

describe('areaOf', () => {
  it('finds the area a point is in', () => {
    expect(areaOf(amityDrop, areas)?.id).toBe('amity');
    expect(areaOf({ lat: 27.2012, lng: 75.977 }, areas)?.id).toBe('achrol');
  });
  it('returns null outside every area', () => {
    expect(areaOf({ lat: 27.3, lng: 76.1 }, areas)).toBeNull();
  });
});

describe('rankRiders', () => {
  const order = { pickup: shop, drop: amityDrop, cod: true };

  it('offers the nearest rider first', () => {
    const near = rider('near', 27.179, 75.955);
    const far = rider('far', 27.19, 75.965);
    expect(rankRiders(order, [far, near], areas).map((r) => r.riderId)).toEqual(['near', 'far']);
  });

  it('puts a rider heading to the drop area first, even if farther', () => {
    const near = rider('near', 27.179, 75.955);
    const heading = rider('heading', 27.19, 75.965, { headingAreaId: 'amity' });
    const ranked = rankRiders(order, [near, heading], areas);
    expect(ranked.map((r) => r.riderId)).toEqual(['heading', 'near']);
    expect(ranked[0]!.routeMatch).toBe(true);
    expect(ranked[1]!.routeMatch).toBe(false);
  });

  it('heading somewhere else is no route match', () => {
    const [r] = rankRiders(order, [rider('a', 27.179, 75.955, { headingAreaId: 'achrol' })], areas);
    expect(r!.routeMatch).toBe(false);
  });

  it('leaves out riders more than 3 km from the shop', () => {
    expect(rankRiders(order, [rider('far', 27.23, 75.99)], areas)).toEqual([]);
  });

  it('leaves out riders at the cash limit for cash orders only', () => {
    const full = rider('full', 27.179, 75.955, { cashHeldPaise: 200_000 });
    expect(rankRiders(order, [full], areas)).toEqual([]);
    expect(rankRiders({ ...order, cod: false }, [full], areas).map((r) => r.riderId)).toEqual(['full']);
    expect(canTakeCash({ cashHeldPaise: 199_999, cashLimitPaise: 200_000 })).toBe(true);
  });

  it('gives the road distance to the shop (straight line x 1.3)', () => {
    const [r] = rankRiders(order, [rider('a', 27.1871, 75.9549)], areas); // 1 km north
    expect(r!.riderMeters).toBeGreaterThan(1250);
    expect(r!.riderMeters).toBeLessThan(1350);
  });
});
