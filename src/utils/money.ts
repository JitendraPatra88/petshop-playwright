/**
 * Money helpers.
 *
 * All arithmetic is done in integer fils (1 AED = 100 fils), so an assertion such as
 * "subtotal = unit price x quantity" can never fail because of floating-point drift.
 */

/** "AED 1,234.50", capturing the number. `\s` also matches the non-breaking space the site uses. */
const AED_AMOUNT = String.raw`AED\s*([\d,]+(?:\.\d{1,2})?)`;

/** Convert a displayed number ("1,234.50") to fils. Throws if it is not a number. */
export function toFils(amount: string): number {
  const numeric = Number(amount.replace(/,/g, ''));
  if (!Number.isFinite(numeric)) throw new Error(`Not a number: ${amount}`);
  return Math.round(numeric * 100);
}

/** Every AED amount in a text, in reading order. Empty when there is none. */
export function parseAllAed(text: string): number[] {
  return [...text.matchAll(new RegExp(AED_AMOUNT, 'gi'))].map((match) => toFils(match[1]));
}

/** The first AED amount in a text. Throws (quoting the text) when there is none. */
export function parseAed(text: string): number {
  const [first] = parseAllAed(text);
  if (first === undefined) throw new Error(`No AED amount found in: "${text}"`);
  return first;
}

/**
 * The AED amount that follows a label: ("Subtotal AED 98.00", "Subtotal") -> 9800.
 * Accepts a minus sign in between ("Product Discount - AED 5"). Throws when absent.
 */
export function parseAedAfter(text: string, label: string): number {
  const match = text.match(new RegExp(String.raw`${label}\s*-?\s*${AED_AMOUNT}`, 'i'));
  if (!match) throw new Error(`"${label} AED ..." not found in: "${text}"`);
  return toFils(match[1]);
}

/** A cost cell that may read "AED 20.00", "Free" (0) or still be empty (null). */
export function parseCost(text: string): number | null {
  if (/AED/.test(text)) return parseAed(text);
  return /free/i.test(text) ? 0 : null;
}

/** Format fils for readable assertion messages and report annotations. */
export function formatAed(fils: number): string {
  return `AED ${(fils / 100).toFixed(2)}`;
}

/** Add up a list of fils amounts. */
export function sumFils(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** VAT contained in a VAT-inclusive amount, rounded to the nearest fil. */
export function includedVat(grossFils: number, ratePercent: number): number {
  return Math.round((grossFils * ratePercent) / (100 + ratePercent));
}
