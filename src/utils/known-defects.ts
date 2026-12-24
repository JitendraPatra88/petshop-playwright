import { test } from '@playwright/test';

/**
 * Record that a check was deliberately not enforced because of a logged defect.
 *
 * It appears as an annotation on the test in the HTML report, so a green run never
 * hides a known problem. Every id must exist in docs/BUGS.md.
 */
export function noteKnownDefect(id: string, description: string): void {
  test.info().annotations.push({ type: 'known-defect', description: `${id}: ${description} (see docs/BUGS.md)` });
}
