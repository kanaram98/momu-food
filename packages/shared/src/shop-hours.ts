/**
 * Opening hours (doc 02 P-PROF-01, P-STAT-01): the shop opens only within its saved hours
 * [Proposal] and closes by itself at closing time. Times are India time, "HH:MM", 24-hour.
 * Hours can pass midnight, e.g. 18:00–02:00.
 */
export const HOURS_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "18:30" -> 1110 (minutes after midnight). */
export const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Minutes after midnight in India (UTC+5:30, no daylight saving) for this moment. */
export function indiaMinutes(at: Date = new Date()): number {
  const m = at.getUTCHours() * 60 + at.getUTCMinutes() + 330;
  return m % (24 * 60);
}

/** Is this moment inside the opening hours? No hours saved = always allowed. */
export function withinHours(open: string | null | undefined, close: string | null | undefined, at: Date = new Date()): boolean {
  if (!open || !close) return true;
  const now = indiaMinutes(at);
  const o = minutesOf(open);
  const c = minutesOf(close);
  if (o === c) return true; // open all day
  return o < c ? now >= o && now < c : now >= o || now < c; // c < o: the hours pass midnight
}

/** "18:30" -> "6:30 pm" */
export function clockText(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  const m = hhmm.slice(3, 5);
  const ampm = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${ampm}`;
}
