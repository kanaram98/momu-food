/**
 * App versions like "1.4.2" (doc 03 R-APP-01, doc 04 A-SET-04): a phone app older than the
 * minimum must be updated before the rider goes Available. Missing parts count as 0, and
 * an app that sends no version at all counts as the oldest.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

/** True when `version` is below `min`. No minimum set: never too old. */
export function appTooOld(
  version: string | null | undefined,
  min: string | null | undefined,
): boolean {
  if (!min) return false;
  return compareVersions(version?.trim() || '0', min) < 0;
}
