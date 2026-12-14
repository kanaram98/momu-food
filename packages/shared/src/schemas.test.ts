import { describe, expect, it } from 'vitest';
import { addressInputSchema, addressUpdateSchema, loginAppSchema, placeOrderSchema, riderStateSchema } from './schemas';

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

describe('addressInputSchema', () => {
  const pin = { lat: 27.1781, lng: 75.9549 };

  it('needs an address line of 3-150 characters and a pin', () => {
    expect(addressInputSchema.safeParse({ addressLine: 'Rm', pin }).success).toBe(false);
    expect(addressInputSchema.safeParse({ addressLine: 'x'.repeat(151), pin }).success).toBe(false);
    expect(addressInputSchema.safeParse({ addressLine: 'Room 12, Gate 2' }).success).toBe(false);
    expect(addressInputSchema.safeParse({ addressLine: 'Room 12, Gate 2', pin }).success).toBe(true);
  });

  it('uses "other" as the label when none is given, and turns empty boxes into "none"', () => {
    const a = addressInputSchema.parse({ addressLine: '  Shiv PG, room 4  ', landmark: '  ', note: '', pin });
    expect(a).toMatchObject({ label: 'other', addressLine: 'Shiv PG, room 4' });
    expect(a.landmark).toBeUndefined();
    expect(a.note).toBeUndefined();
  });

  it('limits the rider note to 200 characters', () => {
    expect(addressInputSchema.safeParse({ addressLine: 'Room 12', note: 'x'.repeat(201), pin }).success).toBe(false);
  });

  it('cannot change the default flag through an edit', () => {
    const edited = addressUpdateSchema.parse({ addressLine: 'Room 12', pin, isDefault: true });
    expect('isDefault' in edited).toBe(false);
  });
});
