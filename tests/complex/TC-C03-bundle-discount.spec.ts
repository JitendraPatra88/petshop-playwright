import { test, expect } from '../../src/fixtures/test';
import { formatAed, sumFils } from '../../src/utils/money';
import catalog from '../../test-data/catalog.json';

test.describe('TC-C03 "Buy Together" bundle discount', () => {
  test(
    'bundle added from the product page is priced in the cart exactly as advertised',
    { tag: ['@regression', '@P2', '@complex'] },
    async ({ productPage, cartPage }) => {
      let offer!: Awaited<ReturnType<typeof productPage.readBundleOffer>>;

      await test.step('Open a product that currently offers a "Buy Together" bundle', async () => {
        let found = '';
        for (const path of catalog.bundleCandidates) {
          await productPage.goto(path);
          // Bundles are injected by a recommendation service after load: wait for it, but tolerate absence.
          const visible = await productPage.bundle
            .waitFor({ state: 'visible', timeout: 15_000 })
            .then(() => true, () => false);
          if (visible) {
            found = path;
            break;
          }
        }
        test.skip(!found, 'No bundle offered on any candidate product right now (merchandising changed)');
        test.info().annotations.push({ type: 'product', description: found });
      });

      await test.step('Read the advertised offer and check its own arithmetic', async () => {
        offer = await productPage.readBundleOffer();
        test.info().annotations.push({
          type: 'offer',
          description: `${offer.productNames.length} items, ${formatAed(offer.bundlePriceFils)} (was ${formatAed(
            offer.bundleCompareAtFils,
          )}), save ${formatAed(offer.advertisedSavingFils)}`,
        });
        expect(offer.productNames.length).toBeGreaterThanOrEqual(2);
        expect(formatAed(offer.bundleCompareAtFils - offer.bundlePriceFils)).toBe(formatAed(offer.advertisedSavingFils));
      });

      await test.step('Add the whole bundle to the cart', async () => {
        await productPage.addBundleToCart();
        await productPage.cartDrawer.goToCart();
        await expect(cartPage.heading).toBeVisible();
      });

      await test.step('Cart contains every bundle item exactly once', async () => {
        await cartPage.expectLineCount(offer.productNames.length);
        const lines = await cartPage.readLines();
        expect(lines.map((l) => l.name).sort()).toEqual([...offer.productNames].sort());
        expect(lines.every((l) => l.quantity === 1)).toBe(true);
      });

      await test.step('Discount maths: Product Total - Product Discount = Subtotal = advertised bundle price', async () => {
        const lines = await cartPage.readLines();
        const productTotal = await cartPage.summaryAmount('Product Total');
        const discount = await cartPage.summaryAmount('Product Discount');
        const subtotal = await cartPage.summaryAmount('Subtotal');

        expect(formatAed(productTotal), 'Product Total = sum of pre-discount prices').toBe(
          formatAed(sumFils(lines.map((l) => l.lineCompareAtFils))),
        );
        expect(formatAed(subtotal), 'Subtotal = sum of charged line totals').toBe(
          formatAed(sumFils(lines.map((l) => l.lineTotalFils))),
        );
        expect(formatAed(productTotal - discount)).toBe(formatAed(subtotal));
        expect(formatAed(discount), 'cart discount = advertised saving').toBe(formatAed(offer.advertisedSavingFils));
        expect(formatAed(subtotal), 'cart subtotal = advertised bundle price').toBe(formatAed(offer.bundlePriceFils));
      });
    },
  );
});
