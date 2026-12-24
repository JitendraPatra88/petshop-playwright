import { test, expect } from '../../src/fixtures/test';
import { env } from '../../config/env';
import { addFirstPurchasableFromListing, type AddedProduct } from '../../src/flows/shopper';
import { formatAed, includedVat } from '../../src/utils/money';
import checkout from '../../test-data/checkout.json';

/**
 * TC-C01 | Guest checkout up to the payment step
 * Level: Complex | Priority: P1 | Packs: smoke, regression
 *
 * Objective
 *   Prove a new customer can go from the homepage to the payment step without an account, and
 *   that the amount to pay is right at every stage. This is the journey that earns the money.
 *
 * Preconditions
 *   Empty cart, not signed in.
 *   SAFETY: no order is ever placed. The test stops at the payment step, CheckoutPage has no
 *   way to click "Pay now", and the orderSafetyNet fixture blocks order submission.
 *
 * Test data
 *   checkout.json         search term, quantity, dummy address, VAT rate
 *   GUEST_CHECKOUT_EMAIL  an @example.com address, which can never receive mail
 *
 * Steps
 *   1. Search from the homepage and add the first product that can be bought.
 *   2. In the cart, set the quantity to 2.
 *   3. Continue to checkout as a guest.
 *   4. Compare the checkout order summary with the cart.
 *   5. Enter a guest name, email and UAE address.
 *   6. Check the totals.
 *   7. Check the payment step, and stop.
 *
 * Expected result
 *   2. Subtotal = unit price x 2.
 *   3. Shopify checkout opens.
 *   4. Same product, quantity and amount. Checkout subtotal = cart subtotal.
 *   5. At least one shipping method, each with a price or "Free".
 *   6. Total = Subtotal + Shipping. Included VAT = Total x 5/105, within 1 fil.
 *      The Pay now button shows the Total.
 *   7. Payment methods are listed and Pay now is enabled. It is not clicked.
 */
test.describe('TC-C01 Guest checkout up to the payment step', () => {
  test(
    'cart, delivery and totals agree from browse to payment (no order placed)',
    { tag: ['@smoke', '@regression', '@P1', '@complex'] },
    async ({ homePage, searchResultsPage, productPage, cartPage, checkoutPage }) => {
      const { searchTerm, quantity, guestAddress, vatRatePercent } = checkout;
      let product: AddedProduct;
      let cartSubtotal = 0;

      await test.step(`1. Search "${searchTerm}" and add the first product that can be bought`, async () => {
        await homePage.goto();
        await homePage.header.search(searchTerm);
        await searchResultsPage.expectResultsFor(searchTerm);
        product = await addFirstPurchasableFromListing(searchResultsPage.listing, productPage);
        test.info().annotations.push({
          type: 'product',
          description: `${product.name} @ ${formatAed(product.unitPriceFils)}`,
        });
      });

      await test.step(`2. Cart: at quantity ${quantity}, subtotal = unit price x ${quantity}`, async () => {
        await cartPage.goto();
        await cartPage.expectLineCount(1);
        await cartPage.setQuantity(product.name, quantity);
        cartSubtotal = product.unitPriceFils * quantity;
        await cartPage.expectSubtotal(cartSubtotal);
      });

      await test.step('3. Continue to checkout as a guest', async () => {
        await cartPage.proceedToCheckoutAsGuest();
        await checkoutPage.expectOpen();
      });

      await test.step('4. The checkout summary matches the cart', async () => {
        await checkoutPage.revealOrderSummary();
        const lines = await checkoutPage.readLines();
        expect(lines).toHaveLength(1);
        expect(lines[0].description).toContain(product.name);
        expect(lines[0].quantity).toBe(quantity);
        expect(formatAed(lines[0].priceFils)).toBe(formatAed(cartSubtotal));
        expect(await checkoutPage.costRow('Subtotal'), 'checkout subtotal (fils)').toBe(cartSubtotal);
      });

      await test.step('5. A guest UAE address brings up priced shipping methods', async () => {
        await checkoutPage.fillGuestDetails(env.guestCheckoutEmail, guestAddress);
        const options = await checkoutPage.readShippingOptions();
        test.info().annotations.push({
          type: 'shipping-options',
          description: options.map((option) => option.text).join(' || '),
        });
        const unpriced = options.filter((option) => option.costFils === null);
        expect(unpriced, 'shipping methods without a price or "Free"').toEqual([]);
      });

      await test.step('6. Total = Subtotal + Shipping, VAT is right, Pay now shows the total', async () => {
        await expect
          .poll(() => checkoutPage.costRow('Shipping'), { message: 'shipping cost is applied' })
          .not.toBeNull();
        const shipping = (await checkoutPage.costRow('Shipping')) ?? NaN;
        const total = (await checkoutPage.costRow('Total')) ?? NaN;
        expect(formatAed(total)).toBe(formatAed(cartSubtotal + shipping));
        const vatDifference = (await checkoutPage.includedTaxesFils()) - includedVat(total, vatRatePercent);
        expect(Math.abs(vatDifference), 'VAT difference (fils)').toBeLessThanOrEqual(1);
        expect(formatAed(await checkoutPage.payNowAmountFils())).toBe(formatAed(total));
      });

      await test.step('7. The payment step is reached. STOP: Pay now is never clicked', async () => {
        await checkoutPage.expectPaymentStepReached();
      });
    },
  );
});
