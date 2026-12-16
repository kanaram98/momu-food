import { describe, expect, it } from 'vitest';
import {
  addressInputSchema,
  addressUpdateSchema,
  loginAppSchema,
  placeOrderSchema,
  profileSchema,
  profileSetupSchema,
  riderStateSchema,
  searchQuerySchema,
  shopListQuerySchema,
  staffAddSchema,
} from './schemas';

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

describe('shop list and search queries', () => {
  it('reads lat and lng from the address bar as numbers, both or neither', () => {
    expect(shopListQuerySchema.parse({ lat: '27.18', lng: '75.95' })).toEqual({ lat: 27.18, lng: 75.95 });
    expect(shopListQuerySchema.parse({})).toEqual({});
    expect(shopListQuerySchema.safeParse({ lat: '27.18' }).success).toBe(false);
  });

  it('needs at least 2 letters to search', () => {
    expect(searchQuerySchema.safeParse({ q: ' p ' }).success).toBe(false);
    expect(searchQuerySchema.parse({ q: ' pa ' }).q).toBe('pa');
  });
});

describe('profile', () => {
  it('needs a name of 2-60 letters and tidies spaces', () => {
    expect(profileSchema.safeParse({ name: 'R' }).success).toBe(false);
    expect(profileSchema.safeParse({ name: 'x'.repeat(61) }).success).toBe(false);
    expect(profileSchema.parse({ name: '  Rohit   Kumar ' })).toEqual({ name: 'Rohit Kumar', language: 'en' });
  });

  it('accepts an empty or a valid second phone, in +91 form', () => {
    expect(profileSchema.parse({ name: 'Rohit', secondPhone: '' }).secondPhone).toBeUndefined();
    expect(profileSchema.parse({ name: 'Rohit', secondPhone: '90000 00002' }).secondPhone).toBe('+919000000002');
    expect(profileSchema.safeParse({ name: 'Rohit', secondPhone: '12345' }).success).toBe(false);
  });

  it('only Hindi or English', () => {
    expect(profileSchema.safeParse({ name: 'Rohit', language: 'hi' }).success).toBe(true);
    expect(profileSchema.safeParse({ name: 'Rohit', language: 'fr' }).success).toBe(false);
  });

  it('first-time setup needs the terms ticked', () => {
    expect(profileSetupSchema.safeParse({ name: 'Rohit' }).success).toBe(false);
    expect(profileSetupSchema.safeParse({ name: 'Rohit', acceptTerms: false }).success).toBe(false);
    expect(profileSetupSchema.safeParse({ name: 'Rohit', acceptTerms: true }).success).toBe(true);
  });
});

describe('staffAddSchema', () => {
  it('gives the phone in +91 form and tidies the name', () => {
    expect(staffAddSchema.parse({ phone: '90000 00041', name: '  Sita   Devi ' })).toEqual({
      phone: '+919000000041',
      name: 'Sita Devi',
    });
  });

  it('refuses a bad phone or a too-short name', () => {
    expect(staffAddSchema.safeParse({ phone: '12345', name: 'Sita' }).success).toBe(false);
    expect(staffAddSchema.safeParse({ phone: '9000000041', name: 'S' }).success).toBe(false);
  });
});

describe('placeOrderSchema with a saved address', () => {
  const base = {
    shopId: '7f0b8f0e-2c5d-4f7a-9a52-6a1d2c1b9f10',
    items: [{ menuItemId: '0b1f8f0e-2c5d-4f7a-9a52-6a1d2c1b9f11', qty: 2 }],
    paymentMethod: 'cod',
    idempotencyKey: 'test-12345',
  };
  const addressId = '1a2b8f0e-2c5d-4f7a-9a52-6a1d2c1b9f12';
  const drop = { line: 'Room 12, Gate 2', pin: { lat: 27.17, lng: 75.96 } };

  it('takes a saved address or a typed one, but not both or neither', () => {
    expect(placeOrderSchema.safeParse({ ...base, addressId }).success).toBe(true);
    expect(placeOrderSchema.safeParse({ ...base, drop }).success).toBe(true);
    expect(placeOrderSchema.safeParse({ ...base, addressId, drop }).success).toBe(false);
    expect(placeOrderSchema.safeParse(base).success).toBe(false);
  });

  it('limits the cooking note to 200 characters and quantities to 1-50', () => {
    expect(placeOrderSchema.safeParse({ ...base, addressId, note: 'x'.repeat(201) }).success).toBe(false);
    expect(
      placeOrderSchema.safeParse({ ...base, addressId, items: [{ ...base.items[0], qty: 51 }] }).success,
    ).toBe(false);
  });
});
