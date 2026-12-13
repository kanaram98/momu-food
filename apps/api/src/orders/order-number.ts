import type { Prisma } from '../generated/prisma/client';

/** Today's date in India time as YYMMDD, e.g. 261212. */
export function istDay(now = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(2, 10).replace(/-/g, '');
}

/**
 * Next short order number for people, e.g. MF-261212-007 (doc 05: order_counters).
 * One SQL statement adds 1 to today's counter and returns it, so two orders at the
 * same moment always get different numbers. Must run inside the order's transaction.
 */
export async function nextOrderNo(tx: Prisma.TransactionClient): Promise<string> {
  const day = istDay();
  const rows = await tx.$queryRaw<{ last_no: number }[]>`
    INSERT INTO order_counters (day, last_no) VALUES (${day}, 1)
    ON CONFLICT (day) DO UPDATE SET last_no = order_counters.last_no + 1
    RETURNING last_no`;
  const no = rows[0]!.last_no;
  return `MF-${day}-${String(no).padStart(3, '0')}`;
}
