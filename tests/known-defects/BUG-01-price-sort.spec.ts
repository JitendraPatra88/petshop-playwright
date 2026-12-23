import { test, expect } from '../../src/fixtures/test';
import { formatAed, isAscending } from '../../src/utils/money';
import catalog from '../../test-data/catalog.json';

/**
 * Known-defect detector (NOT one of the 10 journeys).
 *
 * BUG-01: "Price: Low - High" does not order products by the price the shopper
 * sees (observed: AED 219 and AED 345 single-variant items listed before AED 49 items).
 *
 * Why not `test.fail()`? It passes on ANY failure, so a broken locator would
 * look like "bug still present". Here every step must succeed and only the
 * final, specific condition encodes the defect. When the site is fixed this
 * test fails with a clear message: flip the assertion and promote it to a
 * normal regression test.
 */
test.describe('BUG-01 Known defect: price sort order', () => {
  test(
    '"Price: Low - High" still lists displayed prices out of order (BUG-01 reproduces)',
    {
      tag: ['@regression', '@known-defect', '@P2'],
      annotation: { type: 'issue', description: 'BUG-01 (see docs/BUGS.md)' },
    },
    async ({ collectionPage }) => {
      const { collectionPath, option } = catalog.sortCheck;
      let prices: number[] = [];

      await test.step('Open the category and apply the price sort', async () => {
        await collectionPage.goto(collectionPath);
        await collectionPage.listing.expectHasProducts(5);
        const relevanceOrder = (await collectionPage.listing.productNames()).join('|');
        await collectionPage.sortBy(option);
        await expect(collectionPage.page).toHaveURL(/sort=price-low-high/);
        // The URL changes before the grid re-renders. Without this wait a browser can read the
        // OLD (relevance) order, which is also "not ascending" - a pass for the wrong reason.
        await expect
          .poll(async () => (await collectionPage.listing.productNames()).join('|'), {
            message: 'listing re-rendered in the new sort order',
          })
          .not.toBe(relevanceOrder);
      });

      await test.step('Read displayed prices in listing order', async () => {
        await expect
          .poll(async () => (await collectionPage.listing.readCards()).filter((c) => c.priceFils !== null).length)
          .toBeGreaterThanOrEqual(5);
        prices = (await collectionPage.listing.readCards())
          .map((c) => c.priceFils)
          .filter((p): p is number => p !== null);
        test.info().annotations.push({ type: 'prices', description: prices.slice(0, 20).map(formatAed).join(', ') });
      });

      await test.step('Defect still present: prices are NOT ascending', async () => {
        expect(
          isAscending(prices),
          'BUG-01 appears FIXED (prices ascending). Flip this assertion and move the test to regression.',
        ).toBe(false);
      });
    },
  );
});
