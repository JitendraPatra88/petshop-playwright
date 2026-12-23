/**
 * Money helpers. All arithmetic is done in integer fils (1 AED = 100 fils)
 * so assertions such as "subtotal = unit x qty" never suffer floating-point drift.
 */

const AED_AMOUNT = /AED\s*([\d,]+(?:\.\d{1,2})?)/i;
const AED_AMOUNT_GLOBAL = /AED\s*([\d,]+(?:\.\d{1,2})?)/gi;

/** Parse the first "AED 1,234.50" occurrence in a string into fils. */
export function parseAed(text: string): number {
  const match = text.match(AED_AMOUNT);
  if (!match) throw new Error(`No AED amount found in: "${text}"`);
  return toFils(match[1]);
}

/** Parse every AED amount in a string, in order, into fils. */
export function parseAllAed(text: string): number[] {
  return [...text.matchAll(AED_AMOUNT_GLOBAL)].map((m) => toFils(m[1]));
}

export function toFils(amount: string | number): number {
  const numeric = typeof amount === 'number' ? amount : Number(amount.replace(/,/g, ''));
  if (!Number.isFinite(numeric)) throw new Error(`Not a number: ${amount}`);
  return Math.round(numeric * 100);
}

export function formatAed(fils: number): string {
  return `AED ${(fils / 100).toFixed(2)}`;
}

export function sumFils(values: number[]): number {
  return values.reduce((total, v) => total + v, 0);
}

/** VAT contained in a VAT-inclusive amount, rounded to the nearest fil. */
export function includedVat(grossFils: number, ratePercent: number): number {
  return Math.round((grossFils * ratePercent) / (100 + ratePercent));
}

export function isAscending(values: number[]): boolean {
  return values.every((v, i) => i === 0 || values[i - 1] <= v);
}
