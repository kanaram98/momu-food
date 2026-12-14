import { describe, expect, it } from 'vitest';
import { loginAppSchema, placeOrderSchema, riderStateSchema } from './schemas';

describe('rider schemas', () => {
  it('accepts the rider app at login', () => {
    expect(loginAppSchema.parse('rider')).toBe('rider');
  });

  it('needs a location to go Available, but not for Busy or Offline', () => {
    expect(riderStateSchema.safeParse({ state: 'available' }).success).toBe(false);
    expect(riderStateSchema.safeParse({ state: 'available', location: { lat: 27.18, lng: 75.95 } }).success).toBe(true);
    expect(riderStateSchema.safeParse({ state: 'busy' }).success).toBe(true);
    expect(riderStateSchema.safeParse({ state: 'offline' }).success).toBe(true);
  });
});

describe('placeOrderSchema', () => {
  const base = {
    shopId: '7f0b8f0e-2c5d-4f7a-9a52-6a1d2c1b9f10',
    items: [{ menuItemId: '0b1f8f0e-2c5d-4f7a-9a52-6a1d2c1b9f11', qty: 1 }],
    paymentMethod: 'cod',
    idempotencyKey: 'test-12345',
  };

  it('needs the map pin', () => {
    expect(placeOrderSchema.safeParse({ ...base, drop: { line: 'Room 12, Gate 2' } }).success).toBe(false);
    expect(
      placeOrderSchema.safeParse({ ...base, drop: { line: 'Room 12, Gate 2', pin: { lat: 27.17, lng: 75.96 } } }).success,
    ).toBe(true);
  });
});
