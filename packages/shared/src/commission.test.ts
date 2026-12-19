import { describe, expect, it } from 'vitest';
import { otherAppsCost, percentText, shopShare } from './commission';

describe('shop share', () => {
  it('takes 10% of the food plus 18% GST on it, packaging untouched', () => {
    // ₹250 food + ₹15 packaging: commission ₹25, GST ₹4.50, shop gets ₹235.50
    expect(shopShare(25_000, 1_500, 1000)).toEqual({
      commissionPaise: 2_500,
      commissionGstPaise: 450,
      sharePaise: 23_550,
    });
  });

  it('rounds to whole paise', () => {
    expect(shopShare(12_345, 0, 1250)).toEqual({
      commissionPaise: 1_543,
      commissionGstPaise: 278,
      sharePaise: 10_524,
    });
  });

  it('estimates other apps at 25% + GST', () => {
    expect(otherAppsCost(25_000)).toBe(6_250 + 1_125);
  });

  it('shows the rate as a percent', () => {
    expect(percentText(1000)).toBe('10%');
    expect(percentText(1250)).toBe('12.5%');
  });
});
