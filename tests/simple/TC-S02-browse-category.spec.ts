import { test, expect } from '../../src/fixtures/test';
import catalog from '../../test-data/catalog.json';

const { category } = catalog;

test.describe('TC-S02 Browse a category', () => {
  test(
    `${category.petType} > ${category.subCategoryLink} shows a priced product listing`,
    { tag: ['@smoke', '@regression', '@P1', '@simple'] },
    async ({ collectionPage, page }) => {
      await test.step(`Open the ${category.parentHeading} category`, async () => {
        await collectionPage.goto(category.parentCollectionPath);
        await collectionPage.expectHeading(category.parentHeading);
      });

      await test.step(`Drill into "${category.subCategoryLink}"`, async () => {
        await collectionPage.openSubCategory(category.subCategoryLink);
        await expect(page).toHaveURL(/\/collections\/.*dry-food/);
        await collectionPage.expectHeading(category.subCategoryHeading);
      });

      await test.step('Listing shows products, each with a name and an AED price', async () => {
        await collectionPage.listing.expectHasProducts(category.minimumProductsExpected);
        const cards = await collectionPage.listing.readCards();
        const unpriced = cards.filter((c) => c.priceFils === null || c.priceFils <= 0);
        expect(unpriced, 'every card should show a positive AED price').toEqual([]);
        expect(cards.every((c) => c.name.length > 0 && c.href.includes('/products/'))).toBe(true);
      });
    },
  );
});
