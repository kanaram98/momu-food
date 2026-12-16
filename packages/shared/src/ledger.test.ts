import { describe, expect, it } from 'vitest';
import { BIG_APP_COMMISSION_BP, commissionOn, settleOrder } from './ledger';

// Doc 05 section 6.2: one delivered ₹250 order, ₹15 packaging, ₹20 delivery, ₹5 platform, ₹30 rider pay.
const DOC_EXAMPLE = {
  items: 25000,
  packaging: 1500,
  gstFood: 1325,
  deliveryFee: 2000,
  deliveryGst: 360,
  platformFee: 500,
  platformGst: 90,
  grandTotal: 30775,
  dues: 0,
  creditUsed: 0,
  riderPay: 3000,
  commissionBp: 1000,
};

describe('settleOrder', () => {
  it('matches the doc 05 example to the paisa', () => {
    const s = settleOrder(DOC_EXAMPLE);
    expect(s.commission).toBe(2500);
    expect(s.gstOnCommission).toBe(450);
    expect(s.shop).toBe(23550); // ₹235.50
    expect(s.gst).toBe(2225); // ₹22.25
    expect(s.rider).toBe(3000);
    expect(s.momu).toBe(2000); // ₹20
  });

  it('counts credit spent and dues paid', () => {
    // ₹30 old fee added, ₹50 credit used: the student paid 307.75 + 30 − 50.
    const s = settleOrder({ ...DOC_EXAMPLE, dues: 3000, creditUsed: 5000, grandTotal: 30775 + 3000 - 5000 });
    expect(s.received).toBe(28775);
    expect(s.shop).toBe(23550); // the shop's share doesn't change
  });

  it('lets Momu lose money on an order when rider pay is more than the fees', () => {
    const s = settleOrder({ ...DOC_EXAMPLE, riderPay: 6000 });
    expect(s.momu).toBe(-1000);
  });

  it('refuses amounts that do not add up', () => {
    expect(() => settleOrder({ ...DOC_EXAMPLE, grandTotal: 30000 })).toThrow(/off by/);
  });
});

describe('commissionOn', () => {
  it('rounds to the paisa and adds 18% GST', () => {
    expect(commissionOn(12345, 1000)).toEqual({ commission: 1235, gst: 222 });
    expect(commissionOn(10000, 0)).toEqual({ commission: 0, gst: 0 });
  });

  it('gives the big-app estimate at 25% + GST', () => {
    const { commission, gst } = commissionOn(100000, BIG_APP_COMMISSION_BP);
    expect(commission + gst).toBe(29500);
  });
});
