/**
 * Days and weeks as riders count them: India time (UTC+5:30, no summer time), weeks from
 * Monday. The server runs in UTC, so "today" must never come from the server's own clock.
 */
const IST_MS = 330 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** Start of the India day that `now` falls in. */
export function startOfIndiaDay(now: Date = new Date()): Date {
  const india = new Date(now.getTime() + IST_MS);
  india.setUTCHours(0, 0, 0, 0);
  return new Date(india.getTime() - IST_MS);
}

/** Start of the India week (Monday 00:00) that `now` falls in. */
export function startOfIndiaWeek(now: Date = new Date()): Date {
  const day = startOfIndiaDay(now);
  const weekday = new Date(day.getTime() + IST_MS).getUTCDay(); // 0 Sunday … 6 Saturday
  return new Date(day.getTime() - ((weekday + 6) % 7) * DAY_MS);
}

/** Start of the India month (1st, 00:00) that `now` falls in. */
export function startOfIndiaMonth(now: Date = new Date()): Date {
  const india = new Date(now.getTime() + IST_MS);
  india.setUTCDate(1);
  india.setUTCHours(0, 0, 0, 0);
  return new Date(india.getTime() - IST_MS);
}

/** The India date of a moment, e.g. "2026-12-15". */
export function indiaDate(at: Date): string {
  return new Date(at.getTime() + IST_MS).toISOString().slice(0, 10);
}

/** The India dates from `from` up to and including `to`, one per day. */
export function indiaDates(from: Date, to: Date): string[] {
  const out: string[] = [];
  for (let t = startOfIndiaDay(from).getTime(); t <= to.getTime(); t += DAY_MS)
    out.push(indiaDate(new Date(t)));
  return out;
}
