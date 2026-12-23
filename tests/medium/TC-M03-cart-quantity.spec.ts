import { test, expect } from '../../src/fixtures/test';
import catalog from '../../test-data/catalog.json';
import { formatAed } from '../../src/utils/money';

test.describe('TC-M03 Change quantity in cart', () => {
  test(
    'cart line total and subtotal follow quantity changes (up and down)',
    { tag: ['@smoke', '@regression', '@P1', '@medium'] },
    async ({ productPage, cartPage }) => {
      const target = catalog.cartQuantity;
      let name = '';
      let unitFils = 0;

      await test.step('Add an in-stock product to the cart from its product page', async () => {
        await productPage.gotoFirstAvailable(catalog.productCandidates);
        name = await productPage.productName();
        unitFils = await productPage.currentPriceFils();
        await productPage.addToCart();
        await productPage.cartDrawer.expectOpenWith(name);
      });

      await test.step('Cart shows exactly one line at the product page price', async () => {
        await cartPage.goto();
        await cartPage.expectLineCount(1);
        const [line] = await cartPage.readLines();
        expect(line.name).toBe(name);
        expect(line.quantity).toBe(1);
        expect(formatAed(line.lineTotalFils)).toBe(formatAed(unitFils));
        await cartPage.expectSubtotal(unitFils);
      });

      await test.step(`Increase quantity to ${target}: line total and subtotal = unit x ${target}`, async () => {
        await cartPage.setQuantity(name, target);
        await cartPage.expectSubtotal(unitFils * target);
        const [line] = await cartPage.readLines();
        expect(line.quantity).toBe(target);
        expect(formatAed(line.lineTotalFils)).toBe(formatAed(unitFils * target));
      });

      await test.step('Decrease quantity by one: totals recalculate downwards', async () => {
        await cartPage.decreaseQuantity(name);
        await cartPage.expectSubtotal(unitFils * (target - 1));
        await expect(cartPage.header.cartLink).toHaveText(String(target - 1));
      });
    },
  );
});
