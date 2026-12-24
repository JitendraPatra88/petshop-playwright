import { test, expect } from '../../src/fixtures/test';
import { formatAed } from '../../src/utils/money';
import cart from '../../test-data/cart.json';
import catalog from '../../test-data/catalog.json';

/**
 * TC-M03 | Change quantity in the cart
 * Level: Medium | Priority: P1 | Packs: smoke, regression
 *
 * Objective
 *   Prove the cart charges the right amount when the quantity goes up and when it goes down.
 *
 * Preconditions
 *   Empty cart (new browser session). At least one candidate product is in stock.
 *
 * Test data
 *   catalog.json > productCandidates
 *   cart.json > increasedQuantity
 *
 * Steps
 *   1. Add an in-stock product from its product page.
 *   2. Open the cart.
 *   3. Increase the quantity to 3.
 *   4. Decrease the quantity by 1.
 *
 * Expected result
 *   1. The cart drawer opens and lists the product.
 *   2. One line, quantity 1, at the product page's price. Subtotal = unit price.
 *   3. Line total = subtotal = unit price x 3.
 *   4. Subtotal = unit price x 2, and the cart icon shows 2.
 */
test.describe('TC-M03 Change quantity in cart', () => {
  test(
    'cart line total and subtotal follow quantity changes (up and down)',
    { tag: ['@smoke', '@regression', '@P1', '@medium'] },
    async ({ productPage, cartPage }) => {
      const increased = cart.increasedQuantity;
      const decreased = increased - 1;
      let name = '';
      let unitFils = 0;

      await test.step('1. Add an in-stock product from its product page', async () => {
        await productPage.gotoFirstAvailable(catalog.productCandidates);
        name = await productPage.productName();
        unitFils = await productPage.currentPriceFils();
        await productPage.addToCart();
        await productPage.cartDrawer.expectOpenWith(name);
      });

      await test.step('2. The cart has one line at the product page price', async () => {
        await cartPage.goto();
        await cartPage.expectLineCount(1);
        const [line] = await cartPage.readLines();
        expect(line.name).toBe(name);
        expect(line.quantity).toBe(1);
        expect(formatAed(line.lineTotalFils)).toBe(formatAed(unitFils));
        await cartPage.expectSubtotal(unitFils);
      });

      await test.step(`3. Increase to ${increased}: line total = subtotal = unit price x ${increased}`, async () => {
        await cartPage.setQuantity(name, increased);
        await cartPage.expectSubtotal(unitFils * increased);
        const [line] = await cartPage.readLines();
        expect(line.quantity).toBe(increased);
        expect(formatAed(line.lineTotalFils)).toBe(formatAed(unitFils * increased));
      });

      await test.step(`4. Decrease to ${decreased}: subtotal and cart icon follow`, async () => {
        await cartPage.setQuantity(name, decreased);
        await cartPage.expectSubtotal(unitFils * decreased);
        await cartPage.header.expectCartCount(decreased);
      });
    },
  );
});
