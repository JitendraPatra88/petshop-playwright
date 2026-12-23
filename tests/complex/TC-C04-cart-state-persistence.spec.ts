import { test, expect } from '../../src/fixtures/test';
import { addFirstPurchasableFromListing, type AddedProduct } from '../../src/flows/shopper';
import { CartPage } from '../../src/pages/CartPage';
import { formatAed, sumFils } from '../../src/utils/money';
import catalog from '../../test-data/catalog.json';

test.describe('TC-C04 Multi-item cart: maths, spend-tier nudge and persistence', () => {
  test(
    'items from search and category combine correctly, survive removal, reload and a new tab',
    { tag: ['@regression', '@P1', '@complex'] },
    async ({ homePage, searchResultsPage, collectionPage, productPage, cartPage, context }) => {
      let fromSearch: AddedProduct;
      let fromCategory: AddedProduct;

      await test.step('Add product A from a brand search', async () => {
        const { term } = catalog.brandSearches[1];
        await homePage.goto();
        await homePage.header.search(term);
        await searchResultsPage.expectResultsFor(term);
        fromSearch = await addFirstPurchasableFromListing(searchResultsPage.listing, productPage);
        await productPage.cartDrawer.close();
      });

      await test.step('Add product B from category browsing', async () => {
        await collectionPage.goto(catalog.brandFilter.collectionPath);
        fromCategory = await addFirstPurchasableFromListing(collectionPage.listing, productPage, {
          excludeNames: [fromSearch.name],
        });
        test.info().annotations.push({
          type: 'products',
          description: `A=${fromSearch.name} (${formatAed(fromSearch.unitPriceFils)}); B=${fromCategory.name} (${formatAed(fromCategory.unitPriceFils)})`,
        });
      });

      await test.step('Cart shows both lines; subtotal = A + B; header count = 2', async () => {
        await cartPage.goto();
        await cartPage.expectLineCount(2);
        const lines = await cartPage.readLines();
        expect(lines.map((l) => l.name).sort()).toEqual([fromSearch.name, fromCategory.name].sort());
        await cartPage.expectSubtotal(fromSearch.unitPriceFils + fromCategory.unitPriceFils);
        expect(formatAed(await cartPage.summaryAmount('Subtotal'))).toBe(formatAed(sumFils(lines.map((l) => l.lineTotalFils))));
        await cartPage.header.expectCartCount(2);
      });

      await test.step('Spend-tier nudge: "Add AED X more" = next tier threshold - subtotal', async () => {
        await expectNudgeConsistent(cartPage);
      });

      await test.step('Remove product A: one line left, totals and nudge recalculate', async () => {
        await cartPage.remove(fromSearch.name);
        await cartPage.expectLineCount(1);
        await cartPage.expectSubtotal(fromCategory.unitPriceFils);
        await cartPage.header.expectCartCount(1);
        await expectNudgeConsistent(cartPage);
      });

      await test.step('Cart persists after a full page reload', async () => {
        await cartPage.page.reload({ waitUntil: 'load' });
        await cartPage.expectLineCount(1);
        await expect(cartPage.line(fromCategory.name)).toBeVisible();
        await cartPage.expectSubtotal(fromCategory.unitPriceFils);
      });

      await test.step('Cart is shared with a new tab in the same browser session', async () => {
        const secondTab = new CartPage(await context.newPage());
        await secondTab.goto();
        await secondTab.expectLineCount(1);
        await expect(secondTab.line(fromCategory.name)).toBeVisible();
        await secondTab.expectSubtotal(fromCategory.unitPriceFils);
        await secondTab.page.close();
      });
    },
  );
});

async function expectNudgeConsistent(cartPage: CartPage): Promise<void> {
  const subtotal = await cartPage.summaryAmount('Subtotal');
  const nudge = await cartPage.readSpendTierNudge();
  if (!nudge) {
    // Guard against a silent skip: if the promo copy is on the page, our reader is broken.
    await expect(cartPage.main, 'nudge text present but not parsed').not.toContainText(/more for Extra/i);
    test.info().annotations.push({ type: 'nudge', description: `no spend-tier nudge at ${formatAed(subtotal)}` });
    return;
  }
  test.info().annotations.push({
    type: 'nudge',
    description: `subtotal ${formatAed(subtotal)} -> "add ${formatAed(nudge.remainingFils)} more" (tiers ${nudge.thresholdsFils.map(formatAed).join(' / ')})`,
  });
  const nextTier = nudge.thresholdsFils.filter((t) => t > subtotal).sort((a, b) => a - b)[0];
  expect(nextTier, `a tier above ${formatAed(subtotal)} in ${nudge.thresholdsFils.map(formatAed)}`).toBeDefined();
  expect(formatAed(nudge.remainingFils)).toBe(formatAed(nextTier - subtotal));
}
