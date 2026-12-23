import { test, expect } from '../../src/fixtures/test';
import catalog from '../../test-data/catalog.json';

test.describe('TC-S03 Product details page', () => {
  test(
    'product page shows name, AED price, quantity 1 and an enabled Add To Cart',
    { tag: ['@smoke', '@regression', '@P1', '@simple'] },
    async ({ productPage, page }) => {
      let path = '';
      await test.step('Open the first in-stock product from the candidate list', async () => {
        path = await productPage.gotoFirstAvailable(catalog.productCandidates);
        test.info().annotations.push({ type: 'product', description: path });
      });

      await test.step('Name is shown as the page heading and in the browser title', async () => {
        const name = await productPage.productName();
        expect(name.length).toBeGreaterThan(3);
        await expect(page).toHaveTitle(new RegExp(name.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      });

      await test.step('Price is shown in AED and is a positive amount', async () => {
        await expect(productPage.price).toContainText(/AED\s*[\d,]+\.\d{2}/);
        expect(await productPage.currentPriceFils()).toBeGreaterThan(0);
      });

      await test.step('Quantity defaults to 1 and Add To Cart is enabled', async () => {
        await expect(productPage.quantityInput).toHaveValue('1');
        await expect(productPage.addToCartButton).toBeVisible();
        await expect(productPage.addToCartButton).toBeEnabled();
      });

      await test.step('At least one delivery option is advertised', async () => {
        await expect(productPage.standardDeliveryOption.or(productPage.expressDeliveryOption).first()).toBeVisible();
      });
    },
  );
});
