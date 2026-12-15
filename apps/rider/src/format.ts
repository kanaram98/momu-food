/** ₹1,23,456 style (Indian grouping), whole rupees. Works the same on every phone. */
export function rupees(paise: number): string {
  const r = Math.round(paise / 100);
  const s = String(Math.abs(r));
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${r < 0 ? '-' : ''}₹${rest ? `${rest},${last3}` : last3}`;
}

/** +919000000031 -> "+91 ••••• •0031" (shows only the last 4 digits). */
export const maskPhone = (phone: string) => `+91 ••••• •${phone.slice(-4)}`;

export const firstName = (name: string | null) => (name ?? 'Rider').split(' ')[0] ?? 'Rider';

/** "2:45 pm" in India time, the same on every phone. */
export const clock = (iso: string | Date) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** The India date of a moment, "2026-12-15", the same on every phone. */
export const indiaDay = (iso: string | Date) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** "Today", "Yesterday" or "Mon, 14 Dec" for a day heading. */
export function dayLabel(iso: string | Date, now = new Date()): string {
  const day = indiaDay(iso);
  if (day === indiaDay(now)) return 'Today';
  if (day === indiaDay(new Date(now.getTime() - 24 * 60 * 60_000))) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}

/** Cash amounts exactly, paise included when there are any: ₹297.25 (the rider counts cash). */
export function cash(paise: number): string {
  return paise % 100 === 0 ? rupees(paise) : `${rupees(paise - (paise % 100))}.${String(Math.abs(paise % 100)).padStart(2, '0')}`;
}
