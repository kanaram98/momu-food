import { createHmac } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { sameHash, sha256 } from '../common/hash';

/**
 * The 4-digit delivery code (doc 01 S-ORD-02): the student tells it to the rider at the gate.
 *
 * Doc 01 wants it on the order screen at all times; doc 05 keeps only its hash. So the code is
 * worked out from the order number with a secret server key (HMAC): the server can show the
 * same code again, and the database still holds only the hash. Without the key nobody can
 * work it out. On Render the key is generated (render.yaml, DELIVERY_CODE_SECRET).
 */
const DEV_KEY = 'momu-local-development-only';
let warned = false;

function key(): string {
  const k = process.env.DELIVERY_CODE_SECRET?.trim();
  if (k) return k;
  if (!warned) {
    new Logger('DeliveryCode').warn('DELIVERY_CODE_SECRET is not set: using the local development key');
    warned = true;
  }
  return DEV_KEY;
}

/** The order's code, e.g. "0427". */
export function deliveryCodeFor(orderNo: string): string {
  const n = createHmac('sha256', key()).update(`delivery-code:${orderNo}`).digest().readUInt32BE(0);
  return String(n % 10_000).padStart(4, '0');
}

/** What is stored on the order (doc 05 delivery_otp_hash). */
export const deliveryCodeHash = (orderNo: string, code: string) => sha256(`${orderNo}:${code}`);

/**
 * The code to show the student, or null for test orders made before this (their code was
 * random and only shown once) or if the server key changed.
 */
export function shownDeliveryCode(orderNo: string, storedHash: string): string | null {
  const code = deliveryCodeFor(orderNo);
  return sameHash(deliveryCodeHash(orderNo, code), storedHash) ? code : null;
}
