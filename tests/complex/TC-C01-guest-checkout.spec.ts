import { test, expect } from '../../src/fixtures/test';
import { addFirstPurchasableFromListing, type AddedProduct } from '../../src/flows/shopper';
import { formatAed, includedVat } from '../../src/utils/money';
import { env } from '../../config/env';
import catalog from '../../test-data/catalog.json';
import checkout from '../../test-data/checkout.json';

test.describe('TC-C01 Guest checkout up to the payment step', () => {
  test(
    'browse -> cart -> guest checkout: cart, delivery and totals are consistent; payment step reached (no order placed)',
    { tag: ['@smoke', '@regression', '@P1', '@complex'] },
    async ({ homePage, searchResultsPage, productPage, cartPage, checkoutPage }) => {
      const quantity = 2;
      let product: AddedProduct;
      let cartSubtotal = 0;

      await test.step('Find a product via header search and add it to the cart', async () => {
        const { term } = catalog.brandSearches[0];
        await homePage.goto();
        await homePage.header.search(term);
        await searchResultsPage.expectResultsFor(term);
        product = await addFirstPurchasableFromListing(searchResultsPage.listing, productPage);
        test.info().annotations.push({ type: 'product', description: `${product.name} @ ${formatAed(product.unitPriceFils)}` });
      });

      await test.step(`Cart: set quantity to ${quantity} and verify subtotal = unit x ${quantity}`, async () => {
        await cartPage.goto();
        await cartPage.expectLineCount(1);
        await cartPage.setQuantity(product.name, quantity);
        cartSubtotal = product.unitPriceFils * quantity;
        await cartPage.expectSubtotal(cartSubtotal);
      });

      await test.step('Continue to checkout as a guest', async () => {
        await cartPage.proceedToCheckoutAsGuest();
        await checkoutPage.expectLoaded();
        await checkoutPage.revealOrderSummary();
      });

      await test.step('Checkout order summary matches the cart (item, quantity, amounts)', async () => {
        const lines = await checkoutPage.readLines();
        expect(lines).toHaveLength(1);
        expect(lines[0].description).toContain(product.name);
        expect(lines[0].quantity).toBe(quantity);
        expect(formatAed(lines[0].priceFils)).toBe(formatAed(cartSubtotal));
        expect(formatAed((await checkoutPage.costRow('Subtotal')) ?? -1)).toBe(formatAed(cartSubtotal));
      });

      await test.step('Enter a guest UAE address: a delivery method and its cost are offered', async () => {
        await checkoutPage.fillGuestDetails(env.guestCheckoutEmail, checkout.guestAddress);
        const options = await checkoutPage.readShippingOptions();
        test.info().annotations.push({ type: 'shipping-options', description: options.map((o) => o.text).join(' || ') });
        expect(options.length).toBeGreaterThan(0);
        expect(options.every((o) => o.costFils !== null), 'every option shows a price or "Free"').toBe(true);
      });

      await test.step('Totals: Total = Subtotal + Shipping, VAT included at 5%, Pay now shows the total', async () => {
        await expect.poll(() => checkoutPage.costRow('Shipping'), { message: 'shipping cost applied' }).not.toBeNull();
        const subtotal = (await checkoutPage.costRow('Subtotal'))!;
        const shipping = (await checkoutPage.costRow('Shipping'))!;
        const total = (await checkoutPage.costRow('Total'))!;
        expect(formatAed(total)).toBe(formatAed(subtotal + shipping));
        const vat = await checkoutPage.includedTaxesFils();
        expect(Math.abs(vat - includedVat(total, checkout.vatRatePercent)), 'VAT within 1 fil').toBeLessThanOrEqual(1);
        expect(formatAed(await checkoutPage.payNowAmountFils())).toBe(formatAed(total));
      });

      await test.step('Payment step is reached: methods listed, Pay now enabled - and NOT clicked', async () => {
        await expect(checkoutPage.payment).toBeVisible();
        await expect(checkoutPage.payment.getByRole('radio').first()).toBeVisible();
        await expect(checkoutPage.payNowButton).toBeEnabled();
        // Deliberate stop. Brief: never place a real order or submit payment.
      });
    },
  );
});
