import { describe, expect, it } from 'vitest';
import { distanceMeters, formatDistance, insideAnyZone, roadMeters } from './geo';

describe('distanceMeters', () => {
  it('is 0 for the same point', () => {
    expect(distanceMeters({ lat: 27.18, lng: 75.95 }, { lat: 27.18, lng: 75.95 })).toBe(0);
  });

  it('gives about 111 km for one degree of latitude', () => {
    const d = distanceMeters({ lat: 27, lng: 75.95 }, { lat: 28, lng: 75.95 });
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });

  it('is the same both ways', () => {
    const a = { lat: 27.1764, lng: 75.9568 };
    const b = { lat: 27.2051, lng: 75.9707 };
    expect(distanceMeters(a, b)).toBe(distanceMeters(b, a));
  });
});

describe('roadMeters', () => {
  it('adds 30% for roads by default', () => {
    const a = { lat: 27, lng: 75.95 };
    const b = { lat: 27.01, lng: 75.95 };
    expect(roadMeters(a, b)).toBe(Math.round(distanceMeters(a, b) * 1.3));
  });
});

describe('formatDistance', () => {
  it('shows metres below 1 km and km above', () => {
    expect(formatDistance(647)).toBe('650 m');
    expect(formatDistance(3900)).toBe('3.9 km');
    expect(formatDistance(12345)).toBe('12.3 km');
  });
});

describe('insideAnyZone', () => {
  const zone = { center: { lat: 27.1886, lng: 75.9645 }, radiusM: 10_000 };

  it('accepts a point near the centre', () => {
    expect(insideAnyZone({ lat: 27.1781, lng: 75.9549 }, [zone])).toBe(true);
  });

  it('refuses a point about 20 km away (Jaipur city)', () => {
    expect(insideAnyZone({ lat: 26.9124, lng: 75.7873 }, [zone])).toBe(false);
  });

  it('refuses everything when there is no active zone', () => {
    expect(insideAnyZone(zone.center, [])).toBe(false);
  });
});
