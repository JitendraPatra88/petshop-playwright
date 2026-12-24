/**
 * Store-time helpers. Delivery options depend on UAE local time, wherever the suite
 * runs (a CI runner in the US, a laptop in India...).
 */

/** Current time in a time zone as zero-padded 24-hour "HH:MM". */
export function storeTime(timeZone: string, now: Date = new Date()): string {
  // hourCycle h23 (rather than hour12: false) guarantees midnight is "00", never "24".
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
}

/** True when `time` is inside [open, close). Zero-padded "HH:MM" strings sort in time order. */
export function isWithinHours(time: string, open: string, close: string): boolean {
  return time >= open && time < close;
}
