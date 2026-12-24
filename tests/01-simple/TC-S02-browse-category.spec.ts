import { test, expect } from '../../src/fixtures/test';
import catalog from '../../test-data/catalog.json';

const { category } = catalog;

/**
 * TC-S02 | Browse a category (Cat > Dry Food)
 * Level: Simple | Priority: P1 | Packs: smoke, regression
 *
 * Objective
 *   Prove a shopper can reach products by browsing, and that every product shown has a price.
 *
 * Preconditions
 *   None.
 *
 * Test data
 *   catalog.json > category  paths, link text and headings
 *
 * Steps
 *   1. Open the Cat Food category.
 *   2. Click the "Dry Food" sub-category on the page.
 *   3. Read every product card in the listing.
 *
 * Expected result
 *   1. The heading is "Cat Food".
 *   2. The dry-food listing opens, with the heading "Cat Dry Food".
 *   3. At least one product is listed. Every card has a name, a product link and an AED price
 *      above zero.
 */
test.describe('TC-S02 Browse a category', () => {
  test(
    `${category.petType} > ${category.subCategoryLink} shows a priced product listing`,
    { tag: ['@smoke', '@regression', '@P1', '@simple'] },
    async ({ collectionPage }) => {
      await test.step(`1. Open the ${category.parentHeading} category`, async () => {
        await collectionPage.goto(category.parentPath);
        await collectionPage.expectOpen(category.parentPath, category.parentHeading);
      });

      await test.step(`2. Drill into "${category.subCategoryLink}"`, async () => {
        await collectionPage.openSubCategory(category.subCategoryLink);
        await collectionPage.expectOpen(category.subCategoryPath, category.subCategoryHeading);
      });

      await test.step('3. Every product has a name, a link and an AED price', async () => {
        await collectionPage.listing.expectHasProducts();
        const cards = await collectionPage.listing.readCards();
        const incomplete = cards.filter((card) => !card.name || !card.href.includes('/products/') || !card.priceFils);
        expect(incomplete, 'cards without a name, product link or positive price').toEqual([]);
      });
    },
  );
});
