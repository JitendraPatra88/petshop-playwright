import { test, expect } from '../../src/fixtures/test';
import catalog from '../../test-data/catalog.json';

/**
 * TC-S03 | Product details page
 * Level: Simple | Priority: P1 | Packs: smoke, regression
 *
 * Objective
 *   Prove a product page gives a shopper what they need to decide and buy: name, price in AED,
 *   quantity, delivery information and a working Add To Cart button.
 *
 * Preconditions
 *   At least one candidate product is in stock.
 *
 * Test data
 *   catalog.json > productCandidates  a fallback list, so one sold-out product is not a failure
 *
 * Steps
 *   1. Open the first in-stock product.
 *   2. Check the name.
 *   3. Check the price.
 *   4. Check the quantity and the Add To Cart button.
 *   5. Check the delivery options.
 *
 * Expected result
 *   2. The name is the page heading and also appears in the browser title.
 *   3. The price reads "AED n.nn" and is above zero.
 *   4. Quantity is 1. Add To Cart is visible and enabled.
 *   5. At least one delivery option is shown.
 */
test.describe('TC-S03 Product details page', () => {
  test(
    'product page shows name, AED price, quantity 1 and an enabled Add To Cart',
    { tag: ['@smoke', '@regression', '@P1', '@simple'] },
    async ({ productPage }) => {
      await test.step('1. Open the first in-stock product from the candidate list', async () => {
        const path = await productPage.gotoFirstAvailable(catalog.productCandidates);
        test.info().annotations.push({ type: 'product', description: path });
      });

      await test.step('2. The name is the page heading and is in the browser title', async () => {
        const name = await productPage.productName();
        expect(name).not.toBe('');
        await expect.poll(() => productPage.page.title(), { message: 'browser title' }).toContain(name);
      });

      await test.step('3. The price is shown in AED and is above zero', async () => {
        await expect(productPage.price).toContainText(/AED\s*[\d,]+\.\d{2}/);
        expect(await productPage.currentPriceFils()).toBeGreaterThan(0);
      });

      await test.step('4. Quantity is 1 and Add To Cart is enabled', async () => {
        await expect(productPage.quantityInput).toHaveValue('1');
        await expect(productPage.addToCartButton).toBeVisible();
        await expect(productPage.addToCartButton).toBeEnabled();
      });

      await test.step('5. At least one delivery option is shown', async () => {
        await expect(productPage.standardDeliveryOption.or(productPage.expressDeliveryOption).first()).toBeVisible();
      });
    },
  );
});
