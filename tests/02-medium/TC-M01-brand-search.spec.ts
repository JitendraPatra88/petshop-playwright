import { test, expect } from '../../src/fixtures/test';
import catalog from '../../test-data/catalog.json';

/**
 * TC-M01 | Search for a brand (data-driven: one test per brand)
 * Level: Medium | Priority: P1 | Packs: smoke, regression
 *
 * Objective
 *   Prove search returns what the shopper asked for. Irrelevant results lose the sale.
 *
 * Preconditions
 *   None.
 *
 * Test data
 *   catalog.json > brandSearches  add a brand there to get another test, with no code change
 *
 * Steps
 *   1. Open the homepage.
 *   2. Type the brand in the header search and press Enter.
 *   3. Read the title of every product in the results.
 *
 * Expected result
 *   2. The results page opens, with the brand in its heading.
 *   3. At least one product is listed, and every title contains the brand name.
 */
test.describe('TC-M01 Search for a brand', () => {
  for (const brand of catalog.brandSearches) {
    test(
      `searching "${brand}" returns only relevant products`,
      { tag: ['@smoke', '@regression', '@P1', '@medium'] },
      async ({ homePage, searchResultsPage }) => {
        await test.step('1. Open the homepage', async () => {
          await homePage.goto();
        });

        await test.step(`2. Search for "${brand}" from the header`, async () => {
          await homePage.header.search(brand);
          await searchResultsPage.expectResultsFor(brand);
        });

        await test.step(`3. Every product title mentions "${brand}"`, async () => {
          await searchResultsPage.listing.expectHasProducts();
          const names = await searchResultsPage.listing.productNames();
          test.info().annotations.push({ type: 'results', description: `${names.length} products for "${brand}"` });
          const irrelevant = names.filter((name) => !name.toLowerCase().includes(brand.toLowerCase()));
          expect(irrelevant, `results that are not ${brand}`).toEqual([]);
        });
      },
    );
  }
});
