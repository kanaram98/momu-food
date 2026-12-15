import { describe, expect, it } from 'vitest';
import { minutesAway, riderSpot } from './rider-track';

describe('riderSpot', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  it('gives the last place while it is fresh', () => {
    const at = new Date('2026-12-15T11:58:00Z');
    expect(riderSpot({ lastLat: 27.17, lastLng: 75.95, lastSeenAt: at }, now)).toEqual({
      lat: 27.17,
      lng: 75.95,
      at,
    });
  });
  it('hides a place older than 5 minutes, or a missing one', () => {
    expect(
      riderSpot(
        { lastLat: 27.17, lastLng: 75.95, lastSeenAt: new Date('2026-12-15T11:54:59Z') },
        now,
      ),
    ).toBeNull();
    expect(riderSpot({ lastLat: null, lastLng: 75.95, lastSeenAt: now }, now)).toBeNull();
    expect(riderSpot({ lastLat: 27.17, lastLng: 75.95, lastSeenAt: null }, now)).toBeNull();
  });
});

describe('minutesAway', () => {
  it('is road distance at 20 km/h, at least 1 minute', () => {
    // About 1 km straight = 1.3 km by road = 4 minutes.
    expect(minutesAway({ lat: 27.17, lng: 75.95 }, { lat: 27.179, lng: 75.95 })).toBe(4);
    expect(minutesAway({ lat: 27.17, lng: 75.95 }, { lat: 27.17, lng: 75.95 })).toBe(1);
  });
});
