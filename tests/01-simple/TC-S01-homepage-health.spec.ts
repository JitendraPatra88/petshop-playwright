import { test, expect } from '../../src/fixtures/test';
import { noteKnownDefect } from '../../src/utils/known-defects';
import homepage from '../../test-data/homepage.json';

/**
 * TC-S01 | Homepage health
 * Level: Simple | Priority: P1 | Packs: smoke, regression
 *
 * Objective
 *   Prove the shop is open: the homepage loads with everything a shopper needs to start, and
 *   no script on it is failing.
 *
 * Preconditions
 *   New browser session (no cookies, no delivery location).
 *
 * Test data
 *   homepage.json           minimum number of links and sections
 *   console-allowlist.json  reviewed, known console errors, each with a reason
 *
 * Steps
 *   1. Open the homepage.
 *   2. Check the header.
 *   3. Check the merchandising content.
 *   4. Check the footer.
 *   5. Check the browser console.
 *
 * Expected result
 *   2. Title contains "The PetShop". Logo, search, delivery location and cart are visible.
 *   3. At least the minimum number of collection links and section headings are shown.
 *   4. The Cats category link is present and, on desktop, Terms of use and Privacy Policy
 *      (missing on mobile: BUG-06).
 *   5. No console error or uncaught exception outside the allowlist.
 */
test.describe('TC-S01 Homepage health', () => {
  test(
    'homepage loads with header, merchandising, footer and no unexpected console errors',
    { tag: ['@smoke', '@regression', '@P1', '@simple'] },
    async ({ homePage, consoleMonitor }) => {
      await test.step('1. Open the homepage', async () => {
        await homePage.goto();
      });

      await test.step('2. Header: title, logo, search, delivery location and cart are visible', async () => {
        await homePage.expectCoreLayout();
      });

      await test.step('3. Merchandising: enough collection links and section headings', async () => {
        await expect(homePage.collectionLinks.first()).toBeVisible();
        expect(await homePage.collectionLinks.count()).toBeGreaterThanOrEqual(homepage.minimumCollectionLinks);
        expect(await homePage.sectionHeadings.count()).toBeGreaterThanOrEqual(homepage.minimumSectionHeadings);
      });

      await test.step('4. Footer: shopping category and legal links', async () => {
        await homePage.footer.scrollIntoViewIfNeeded();
        await expect(homePage.footerCatsLink).toBeAttached();
        if (homePage.isMobileLayout()) {
          noteKnownDefect('BUG-06', 'mobile footer has no Terms of use / Privacy Policy links');
        } else {
          await expect(homePage.footerTermsLink).toBeAttached();
          await expect(homePage.footerPrivacyLink).toBeAttached();
        }
      });

      await test.step('5. Console: no error outside the reviewed allowlist', async () => {
        expect(consoleMonitor.unexpected(), 'unexpected console errors').toEqual([]);
      });
    },
  );
});
