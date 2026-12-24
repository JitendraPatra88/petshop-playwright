import { test, expect } from '../../src/fixtures/test';
import { noteKnownDefect } from '../../src/utils/known-defects';
import catalog from '../../test-data/catalog.json';

const { category, brandFilter: brand } = catalog;

/**
 * TC-M02 | Filter a listing by brand
 * Level: Medium | Priority: P2 | Pack: regression
 *
 * Objective
 *   Prove a filter narrows the listing correctly, so a shopper can trust what it leaves out.
 *
 * Preconditions
 *   The category stocks the brand.
 *
 * Test data
 *   catalog.json > category.subCategoryPath, brandFilter
 *
 * Steps
 *   1. Open Cat Dry Food and note the products listed.
 *   2. Read the product count next to the brand filter, e.g. "(17)".
 *   3. Apply the brand filter.
 *   4. Read the listing again.
 *
 * Expected result
 *   2. The filter shows a count above zero.
 *   3. The URL carries the filter. On desktop its checkbox is ticked (on mobile it stays
 *      unticked: BUG-04).
 *   4. The listing changed, every product is of that brand, and no more products are shown
 *      than the filter's count promised.
 */
test.describe('TC-M02 Filter a listing by brand', () => {
  test(
    `filtering by "${brand}" narrows the listing to that brand only`,
    { tag: ['@regression', '@P2', '@medium'] },
    async ({ collectionPage }) => {
      let unfiltered: string[] = [];
      let promisedCount = 0;

      await test.step('1. Open the category and note the products listed', async () => {
        await collectionPage.goto(category.subCategoryPath);
        await collectionPage.listing.expectHasProducts(2);
        unfiltered = await collectionPage.listing.productNames();
      });

      await test.step(`2. Read the product count of the "${brand}" filter`, async () => {
        await collectionPage.revealFilters();
        promisedCount = await collectionPage.brandFacetCount(brand);
        expect(promisedCount, 'product count next to the filter').toBeGreaterThan(0);
      });

      await test.step(`3. Apply the "${brand}" filter`, async () => {
        await collectionPage.filterByBrand(brand);
        if (collectionPage.isMobileLayout()) {
          noteKnownDefect('BUG-04', 'mobile filter drawer leaves the applied brand unticked until reload');
        } else {
          await collectionPage.expectBrandFilterChecked(brand);
        }
      });

      await test.step('4. Only that brand is listed, and no more products than promised', async () => {
        await collectionPage.listing.expectChangedFrom(unfiltered);
        const filtered = await collectionPage.listing.productNames();
        test.info().annotations.push({
          type: 'counts',
          description: `filter promises ${promisedCount}, listing shows ${filtered.length}`,
        });
        expect(filtered.length).toBeGreaterThan(0);
        expect(filtered.length).toBeLessThanOrEqual(promisedCount);
        const otherBrands = filtered.filter((name) => !name.toLowerCase().includes(brand.toLowerCase()));
        expect(otherBrands, `products that are not ${brand}`).toEqual([]);
      });
    },
  );
});
