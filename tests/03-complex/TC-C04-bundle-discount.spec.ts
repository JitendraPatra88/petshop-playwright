import { test, expect } from '../../src/fixtures/test';
import type { BundleOffer } from '../../src/pages/ProductPage';
import { formatAed, sumFils } from '../../src/utils/money';
import catalog from '../../test-data/catalog.json';

/**
 * TC-C04 | "Buy Together" bundle: discount maths
 * Level: Complex | Priority: P2 | Pack: regression
 *
 * Objective
 *   Prove a shopper who takes an advertised deal is charged exactly what was advertised.
 *
 * Preconditions
 *   Empty cart. At least one candidate product shows a bundle today. Bundles are merchandising
 *   and can disappear, so without one the test is skipped with a reason rather than failed.
 *
 * Test data
 *   catalog.json > bundleCandidates
 *
 * Steps
 *   1. Open the first candidate product that shows a "Buy Together" bundle.
 *   2. Read the offer: items, bundle price, old price and saving.
 *   3. Click "Add all to cart" and open the cart.
 *   4. Compare the cart lines with the offer.
 *   5. Check the discount maths in the order summary.
 *
 * Expected result
 *   2. At least 2 items. Old price - bundle price = advertised saving.
 *   4. Every bundle item is in the cart exactly once.
 *   5. Product Total = sum of the old prices. Subtotal = sum of the charged prices.
 *      Product Total - Product Discount = Subtotal.
 *      Product Discount = advertised saving. Subtotal = advertised bundle price.
 */
test.describe('TC-C04 "Buy Together" bundle discount', () => {
  test(
    'a bundle costs in the cart exactly what the product page advertised',
    { tag: ['@regression', '@P2', '@complex'] },
    async ({ productPage, cartPage }) => {
      let offer: BundleOffer;

      await test.step('1. Open a product that shows a "Buy Together" bundle', async () => {
        const path = await productPage.gotoFirstWithBundle(catalog.bundleCandidates);
        test.skip(!path, 'No candidate product shows a bundle right now (merchandising changed)');
        test.info().annotations.push({ type: 'product', description: String(path) });
      });

      await test.step('2. The offer adds up: old price - bundle price = saving', async () => {
        offer = await productPage.readBundleOffer();
        const [price, was, saving] = [offer.bundlePriceFils, offer.bundleCompareAtFils, offer.advertisedSavingFils];
        test.info().annotations.push({
          type: 'offer',
          description: `${offer.productNames.length} items, ${formatAed(price)} (was ${formatAed(was)}), save ${formatAed(saving)}`,
        });
        expect(offer.productNames.length).toBeGreaterThanOrEqual(2);
        expect(formatAed(was - price)).toBe(formatAed(saving));
      });

      await test.step('3. Add the whole bundle and open the cart', async () => {
        await productPage.addBundleToCart();
        await productPage.cartDrawer.goToCart();
        await cartPage.expectOpen();
      });

      await test.step('4. Every bundle item is in the cart exactly once', async () => {
        await cartPage.expectLineCount(offer.productNames.length);
        const lines = await cartPage.readLines();
        expect(lines.map((line) => line.name).sort()).toEqual([...offer.productNames].sort());
        expect(lines.filter((line) => line.quantity !== 1), 'lines with a quantity other than 1').toEqual([]);
      });

      await test.step('5. The cart discount is the advertised saving', async () => {
        const lines = await cartPage.readLines();
        const productTotal = await cartPage.summaryAmount('Product Total');
        const discount = await cartPage.summaryAmount('Product Discount');
        const subtotal = await cartPage.summaryAmount('Subtotal');

        expect(formatAed(productTotal), 'Product Total = sum of old prices').toBe(
          formatAed(sumFils(lines.map((line) => line.lineCompareAtFils))),
        );
        expect(formatAed(subtotal), 'Subtotal = sum of charged prices').toBe(
          formatAed(sumFils(lines.map((line) => line.lineTotalFils))),
        );
        expect(formatAed(productTotal - discount), 'Product Total - Discount = Subtotal').toBe(formatAed(subtotal));
        expect(formatAed(discount), 'Discount = advertised saving').toBe(formatAed(offer.advertisedSavingFils));
        expect(formatAed(subtotal), 'Subtotal = advertised bundle price').toBe(formatAed(offer.bundlePriceFils));
      });
    },
  );
});
