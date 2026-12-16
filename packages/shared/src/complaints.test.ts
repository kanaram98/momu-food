import { describe, expect, it } from 'vitest';
import { base64Bytes, complaintOpenUntil, complaintSchema } from './complaints';

const photo = { mime: 'image/jpeg' as const, base64: 'AAAA' };
const item = '0b8e5f3a-3c1d-4b2a-9f7e-1a2b3c4d5e6f';

describe('complaintSchema', () => {
  it('needs a photo and the items for a missing item', () => {
    const r = complaintSchema.safeParse({ type: 'missing_item' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0]).sort()).toEqual(['itemIds', 'photo']);
    expect(complaintSchema.safeParse({ type: 'missing_item', itemIds: [item], photo }).success).toBe(true);
  });

  it('needs no photo for a late order', () => {
    expect(complaintSchema.safeParse({ type: 'late' }).success).toBe(true);
  });

  it('needs words for "Other"', () => {
    expect(complaintSchema.safeParse({ type: 'other' }).success).toBe(false);
    expect(complaintSchema.safeParse({ type: 'other', text: 'Rider was rude' }).success).toBe(true);
  });

  it('refuses something that is not base64', () => {
    expect(complaintSchema.safeParse({ type: 'spilled', photo: { mime: 'image/jpeg', base64: 'not base64!' } }).success).toBe(false);
  });
});

describe('complaintOpenUntil', () => {
  it('is 30 minutes after delivery', () => {
    expect(complaintOpenUntil(new Date('2026-12-16T10:00:00Z')).toISOString()).toBe('2026-12-16T10:30:00.000Z');
  });
});

describe('base64Bytes', () => {
  it('counts the bytes behind base64', () => {
    expect(base64Bytes('aGVsbG8=')).toBe(5);
    expect(base64Bytes('aGVsbA==')).toBe(4);
    expect(base64Bytes('aGVs')).toBe(3);
  });
});
