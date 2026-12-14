import { describe, expect, it } from 'vitest';
import { calculateBill } from './bill';
import { formatINR, formatRupees, rupees } from './money';

describe('calculateBill', () => {
  it('matches the cart prototype: ₹250 food + ₹15 packing = ₹307.75', () => {
    const bill = calculateBill({
      items: [
        { price: rupees(120), qty: 1 }, // veg thali
        { price: rupees(70), qty: 1 }, // paneer roll
        { price: rupees(60), qty: 1 }, // cold coffee
      ],
      packaging: rupees(15),
    });
    expect(bill.food).toBe(25000);
    expect(bill.foodGst).toBe(1325);
    expect(formatINR(bill.total)).toBe('₹307.75');
  });

  it('matches the item-change refund: ₹190 food, no packing = ₹229.00', () => {
    const bill = calculateBill({ items: [{ price: rupees(190), qty: 1 }], packaging: 0 });
    expect(formatINR(bill.total)).toBe('₹229.00');
  });
});

describe('formatRupees', () => {
  it('groups Indian style and drops empty paise', () => {
    expect(formatRupees(500_000)).toBe('₹5,000');
    expect(formatRupees(1_234_550)).toBe('₹12,345.50');
    expect(formatRupees(30_000)).toBe('₹300');
  });
});
