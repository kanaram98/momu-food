import { describe, expect, it } from 'vitest';
import { codAllowed } from './order-rules';

describe('codAllowed', () => {
  it('lets a new student pay cash up to ₹300', () => {
    expect(codAllowed(0, 30_000).allowed).toBe(true);
    const over = codAllowed(0, 30_001);
    expect(over.allowed).toBe(false);
    if (!over.allowed) expect(over.reason).toContain('₹300');
  });

  it('has no cash limit after the first delivered order', () => {
    expect(codAllowed(1, 450_000).allowed).toBe(true);
  });
});
