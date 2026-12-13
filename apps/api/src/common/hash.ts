import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/** One-way fingerprint. We store this instead of OTPs, delivery codes and login tokens. */
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Compares two hashes in constant time, so an attacker can't guess them by timing. */
export const sameHash = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Random number code with a fixed length, e.g. digits(6) -> "042917". */
export const digits = (length: number) =>
  Array.from({ length }, () => randomInt(0, 10)).join('');

/** Long random login token (256 bits). */
export const newToken = () => randomBytes(32).toString('base64url');
