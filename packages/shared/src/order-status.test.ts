import { describe, expect, it } from 'vitest';
import { canMoveOrder, isFinished } from './order-status';

describe('order status rules (doc 05 section 5)', () => {
  it('lets the shop accept, reject and mark ready', () => {
    expect(canMoveOrder('placed', 'accepted', 'shop')).toBe(true);
    expect(canMoveOrder('placed', 'rejected', 'shop')).toBe(true);
    expect(canMoveOrder('accepted', 'ready', 'shop')).toBe(true);
  });

  it('refuses skipped steps and the wrong person', () => {
    expect(canMoveOrder('placed', 'ready', 'shop')).toBe(false); // must accept first
    expect(canMoveOrder('accepted', 'rejected', 'shop')).toBe(false); // too late to reject
    expect(canMoveOrder('placed', 'accepted', 'student')).toBe(false);
    expect(canMoveOrder('delivered', 'cancelled', 'admin')).toBe(false);
  });

  it('knows the final states', () => {
    expect(isFinished('delivered')).toBe(true);
    expect(isFinished('ready')).toBe(false);
  });
});
