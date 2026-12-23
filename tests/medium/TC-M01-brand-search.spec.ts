import { test, expect } from '../../src/fixtures/test';
import catalog from '../../test-data/catalog.json';

test.describe('TC-M01 Search for a brand', () => {
  for (const { term, mustContain } of catalog.brandSearches) {
    test(
      `searching "${term}" returns only relevant products`,
      { tag: ['@smoke', '@regression', '@P1', '@medium'] },
      async ({ homePage, searchResultsPage }) => {
        await test.step('Start from the homepage like a shopper', async () => {
          await homePage.goto();
        });

        await test.step(`Search for "${term}" from the header`, async () => {
          await homePage.header.search(term);
          await searchResultsPage.expectResultsFor(term);
        });

        await test.step(`Every product title on the results page mentions "${term}"`, async () => {
          await searchResultsPage.listing.expectHasProducts(1);
          const names = await searchResultsPage.listing.productNames();
          const irrelevant = names.filter((name) => !name.toLowerCase().includes(mustContain));
          test.info().annotations.push({ type: 'results', description: `${names.length} products for "${term}"` });
          expect(irrelevant, `Irrelevant results for "${term}"`).toEqual([]);
        });
      },
    );
  }
});
