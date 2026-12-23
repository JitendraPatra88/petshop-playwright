/**
 * The store's delivery options depend on UAE local time, regardless of
 * where the suite runs (a CI runner in the US, a laptop in India...).
 */

export function storeClock(timeZone: string, now: Date = new Date()): { hhmm: string; label: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const hhmm = `${hour === '24' ? '00' : hour}:${minute}`;
  return { hhmm, label: `${hhmm} (${timeZone})` };
}

/** True when `hhmm` is inside [open, close). Strings compare correctly in HH:MM form. */
export function isWithinHours(hhmm: string, open: string, close: string): boolean {
  return hhmm >= open && hhmm < close;
}
