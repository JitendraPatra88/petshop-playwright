import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../../src/fixtures/test';
import baseline from '../../test-data/a11y-baseline.json';

/**
 * A11Y | Homepage accessibility ratchet
 * Stretch item (not one of the 10 journeys) | Priority: P3 | Pack: regression
 *
 * Objective
 *   Stop accessibility from getting worse. The homepage already has critical violations, which
 *   are recorded in a baseline. The test fails only on a critical rule that is NOT in it, so
 *   the backlog does not keep the pipeline red and nothing new slips in.
 *
 * Preconditions
 *   None.
 *
 * Test data
 *   a11y-baseline.json  critical axe rules that already fail. Remove one when it is fixed.
 *
 * Steps
 *   1. Open the homepage.
 *   2. Scan it with axe for WCAG 2.1 A and AA.
 *
 * Expected result
 *   2. No critical violation outside the baseline. All results are attached to the report.
 */
test.describe('A11Y Homepage accessibility ratchet', () => {
  test(
    'homepage has no new critical WCAG 2.1 A/AA violations',
    { tag: ['@regression', '@a11y', '@P3'] },
    async ({ homePage }, testInfo) => {
      await test.step('1. Open the homepage', async () => {
        await homePage.goto();
        await homePage.expectCoreLayout();
      });

      await test.step('2. Scan with axe: no critical violation outside the baseline', async () => {
        const { violations } = await new AxeBuilder({ page: homePage.page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        await testInfo.attach('axe-results.json', {
          body: JSON.stringify(violations, null, 2),
          contentType: 'application/json',
        });
        const summary = violations.map(({ impact, id, nodes }) => `${impact}: ${id} (${nodes.length})`).join('; ');
        testInfo.annotations.push({ type: 'axe-violations', description: summary || 'none' });

        const newCritical = violations.filter(
          ({ impact, id }) => impact === 'critical' && !baseline.knownCriticalRules.includes(id),
        );
        expect(newCritical.map(({ id, help }) => `${id}: ${help}`), 'new critical violations').toEqual([]);
      });
    },
  );
});
