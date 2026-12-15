import { describe, expect, it } from 'vitest';
import { riderStep } from './rider-rules';
import { riderCancelSchema, riderDeliverSchema, riderPickupSchema } from './schemas';

describe('riderStep', () => {
  const at = '2026-12-14T10:00:00Z';
  it('follows the delivery steps in order', () => {
    expect(riderStep({ status: 'accepted', riderAtShopAt: null, arrivedAt: null })).toBe('to_shop');
    expect(riderStep({ status: 'ready', riderAtShopAt: null, arrivedAt: null })).toBe('to_shop');
    expect(riderStep({ status: 'accepted', riderAtShopAt: at, arrivedAt: null })).toBe('at_shop');
    expect(riderStep({ status: 'picked_up', riderAtShopAt: at, arrivedAt: null })).toBe('to_student');
    expect(riderStep({ status: 'picked_up', riderAtShopAt: at, arrivedAt: at })).toBe('at_student');
  });
});

describe('rider delivery inputs', () => {
  const location = { lat: 27.1752, lng: 75.9601 };
  it('needs a 4-digit code to deliver', () => {
    expect(riderDeliverSchema.safeParse({ code: '0427', location }).success).toBe(true);
    expect(riderDeliverSchema.safeParse({ code: '427', location }).success).toBe(false);
    expect(riderDeliverSchema.safeParse({ code: '04a7', location }).success).toBe(false);
  });
  it('needs the packets checked before pick up', () => {
    expect(riderPickupSchema.safeParse({ itemsChecked: true }).success).toBe(true);
    expect(riderPickupSchema.safeParse({ itemsChecked: false }).success).toBe(false);
  });
  it('"Other reason" needs a few words', () => {
    expect(riderCancelSchema.safeParse({ reason: 'bike_problem' }).success).toBe(true);
    expect(riderCancelSchema.safeParse({ reason: 'other' }).success).toBe(false);
    expect(riderCancelSchema.safeParse({ reason: 'other', note: 'Puncture near Achrol' }).success).toBe(true);
  });
});
