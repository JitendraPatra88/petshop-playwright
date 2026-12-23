import { test, expect } from '../../src/fixtures/test';
import { noteKnownDefect } from '../../src/utils/known-defects';

test.describe('TC-S01 Homepage health', () => {
  test(
    'homepage loads with header, merchandising, footer and no unexpected console errors',
    { tag: ['@smoke', '@regression', '@P1', '@simple'] },
    async ({ homePage, consoleMonitor }) => {
      await test.step('Open the homepage', async () => {
        await homePage.goto();
      });

      await test.step('Header essentials are usable: logo, search, delivery location, cart', async () => {
        await homePage.expectCoreLayout();
      });

      await test.step('Merchandising content rendered (content is seasonal, so assert presence, not text)', async () => {
        await expect(homePage.collectionLinks.first()).toBeVisible();
        expect(await homePage.collectionLinks.count()).toBeGreaterThanOrEqual(5);
        expect(await homePage.sectionHeadings.count()).toBeGreaterThanOrEqual(3);
      });

      await test.step('Footer shows shopping categories and legal links', async () => {
        await homePage.footer.scrollIntoViewIfNeeded();
        await expect(homePage.footerCategoryNav.getByRole('link', { name: 'Cats' })).toBeAttached();
        if (homePage.isMobileLayout()) {
          noteKnownDefect('BUG-06', 'mobile footer has no Terms of use / Privacy Policy links');
        } else {
          await expect(homePage.footer.getByRole('link', { name: 'Terms of use' })).toBeAttached();
          await expect(homePage.footer.getByRole('link', { name: 'Privacy Policy' })).toBeAttached();
        }
      });

      await test.step('No console errors or uncaught exceptions beyond the reviewed allowlist', async () => {
        const unexpected = consoleMonitor.unexpected();
        expect(unexpected, `Unexpected console errors:\n${JSON.stringify(unexpected, null, 2)}`).toEqual([]);
      });
    },
  );
});
