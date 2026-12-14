/** All money is kept in whole paise (₹1 = 100 paise) so sums never drift. */
export type Paise = number;

export const rupees = (r: number): Paise => Math.round(r * 100);

/** GST on an amount, rounded to the nearest paisa. Rate in percent, e.g. 5 or 18. */
export const gstOn = (amount: Paise, ratePercent: number): Paise =>
  Math.round((amount * ratePercent) / 100);

/** ₹1,500 style for limits and round amounts; ₹12,345.50 when there are paise. */
export const formatRupees = (amount: Paise): string =>
  amount % 100 === 0 ? '₹' + (amount / 100).toLocaleString('en-IN') : formatINR(amount);

/** ₹1,234.50 style, Indian digit grouping. */
export const formatINR = (amount: Paise): string =>
  '₹' +
  (amount / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
