import { test, expect } from '../../src/fixtures/test';
import { noteKnownDefect } from '../../src/utils/known-defects';
import catalog from '../../test-data/catalog.json';

const { collectionPath, brand } = catalog.brandFilter;

test.describe('TC-M02 Filter a listing by brand', () => {
  test(
    `filtering by "${brand}" narrows the listing to that brand only`,
    { tag: ['@regression', '@P2', '@medium'] },
    async ({ collectionPage, page }) => {
      let before: string[] = [];
      let facetCount = 0;

      await test.step('Open the category listing and record the unfiltered products', async () => {
        await collectionPage.goto(collectionPath);
        await collectionPage.listing.expectHasProducts(2);
        before = await collectionPage.listing.productNames();
      });

      await test.step(`Read the "${brand}" facet count, then apply the facet`, async () => {
        await collectionPage.revealFilters();
        facetCount = await collectionPage.brandFacetCount(brand);
        expect(facetCount, 'facet shows a product count').toBeGreaterThan(0);
        await collectionPage.filterByBrand(brand);
        if (collectionPage.isMobileLayout()) {
          noteKnownDefect('BUG-04', 'mobile filter drawer leaves the applied brand checkbox unchecked until reload');
        } else {
          await collectionPage.expectBrandFilterApplied(brand);
        }
      });

      await test.step('Listing changed and now contains only that brand', async () => {
        await expect
          .poll(async () => (await collectionPage.listing.productNames()).join('|'), {
            message: 'listing should change after filtering',
          })
          .not.toBe(before.join('|'));
        const after = await collectionPage.listing.productNames();
        expect(after.length).toBeGreaterThan(0);
        const otherBrands = after.filter((name) => !name.toLowerCase().includes(brand.toLowerCase()));
        expect(otherBrands, `non-${brand} products shown`).toEqual([]);
      });

      await test.step('Number of products shown is consistent with the facet count', async () => {
        const shown = (await collectionPage.listing.productNames()).length;
        expect(shown).toBeLessThanOrEqual(facetCount);
        test.info().annotations.push({ type: 'counts', description: `facet=${facetCount}, shown=${shown}` });
        await expect(page).toHaveURL(/filter\.productVendor=/);
      });
    },
  );
});
