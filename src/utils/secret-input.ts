import type { Locator } from '@playwright/test';

/**
 * Type a value that must not be recorded, such as a password.
 *
 * Playwright's fill() writes the value into the step title ('Fill "..."'), so it would be
 * readable in the HTML report. This sets the field inside the page instead and tells the
 * page about it, as typing would. A trace still records it, so a test that uses this must
 * also switch tracing off.
 */
export async function fillSecret(input: Locator, value: string): Promise<void> {
  await input.evaluate((element, secret) => {
    // React overrides `value` on the element itself, so the browser's own setter is needed.
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(element, secret);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}
