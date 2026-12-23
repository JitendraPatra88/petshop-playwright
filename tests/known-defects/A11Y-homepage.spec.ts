import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../../src/fixtures/test';
import baseline from '../../test-data/a11y-baseline.json';

/**
 * Accessibility ratchet on the homepage (stretch goal; not one of the 10 journeys).
 * Full axe results are attached to the report. The test fails only on CRITICAL
 * violations whose rule is not already in the reviewed baseline, so the existing
 * backlog does not keep the pipeline red but nothing new slips in.
 */
test.describe('A11Y Homepage accessibility ratchet', () => {
  test(
    'homepage has no new critical WCAG 2.1 A/AA violations',
    { tag: ['@regression', '@a11y', '@P3'] },
    async ({ homePage }, testInfo) => {
      await homePage.goto();
      await homePage.expectCoreLayout();

      const results = await new AxeBuilder({ page: homePage.page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      await testInfo.attach('axe-results.json', {
        body: JSON.stringify(results.violations, null, 2),
        contentType: 'application/json',
      });

      const summary = results.violations.map((v) => `${v.impact}: ${v.id} (${v.nodes.length})`);
      testInfo.annotations.push({ type: 'axe-violations', description: summary.join('; ') || 'none' });

      const known = new Set<string>(baseline.knownCriticalRules);
      const newCritical = results.violations.filter((v) => v.impact === 'critical' && !known.has(v.id));
      expect(newCritical.map((v) => `${v.id}: ${v.help}`), 'new critical a11y violations').toEqual([]);
    },
  );
});
