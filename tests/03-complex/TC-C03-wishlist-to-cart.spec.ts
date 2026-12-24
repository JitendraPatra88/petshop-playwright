import { test, expect } from '../../src/fixtures/test';
import { moveFromWishlistToCart, type AddedProduct } from '../../src/flows/shopper';
import { CartPage } from '../../src/pages/CartPage';
import { WishlistPage } from '../../src/pages/WishlistPage';
import { formatAed } from '../../src/utils/money';
import catalog from '../../test-data/catalog.json';

/**
 * TC-C03 | Wishlist to cart, and it is still there later
 * Level: Complex | Priority: P2 | Pack: regression
 *
 * Objective
 *   Prove a shopper can save a product, move it to the cart later, and lose neither the
 *   wishlist nor the cart when they come back.
 *
 * The journey has two tests, in two files, because the store allows a wishlist with and without an account:
 *   - Guest (this file):   always runs. "Coming back" is a new tab in the same browser.
 *   - Signed in (TC-C03-wishlist-to-cart.signed-in.spec.ts): "coming back" is signing out and
 *     in again. Needs the test account, so without a .env it is SKIPPED, with the reason.
 *
 * Preconditions
 *   Empty wishlist and cart (new browser session). At least one candidate product in stock.
 *   Signed in only: PETSHOP_USER_PHONE and PETSHOP_USER_PASSWORD are set.
 *
 * Test data
 *   catalog.json > productCandidates
 *
 * Steps
 *   1. (Signed in only) Sign in.
 *   2. Open an in-stock product and add it to the wishlist.
 *   3. Open the wishlist from the header.
 *   4. Open the product from the wishlist and add it to the cart.
 *   5. Open the cart.
 *   6. Come back: a new tab (guest), or sign out and in again (signed in).
 *
 * Expected result
 *   2. The heart changes to "Remove from Wishlist" and the header's wishlist count is 1.
 *   3. The wishlist holds exactly that product.
 *   4. The product is added. (The wishlist page itself offers no add button: BUG-13.)
 *   5. The product is in the cart at the price of its product page.
 *   6. The product is still on the wishlist and in the cart.
 */
test.describe('TC-C03 Wishlist to cart', () => {
  test(
    'guest: a saved product moves to the cart, and both survive in a new tab',
    { tag: ['@regression', '@P2', '@complex'] },
    async ({ productPage, wishlistPage, cartPage, context }) => {
      let name = '';
      let product: AddedProduct;

      await test.step('2. Add an in-stock product to the wishlist', async () => {
        await productPage.gotoFirstAvailable(catalog.productCandidates);
        name = await productPage.productName();
        await productPage.addToWishlist();
        await productPage.header.expectWishlistCount(1);
      });

      await test.step('3. The wishlist holds exactly that product', async () => {
        await productPage.header.wishlistLink.click();
        await wishlistPage.expectProducts([name]);
      });

      await test.step('4. Move it to the cart', async () => {
        product = await moveFromWishlistToCart(wishlistPage, productPage, name);
      });

      await test.step('5. The cart has it at the product page price', async () => {
        await cartPage.goto();
        const lines = await cartPage.readLines();
        expect(lines.map((line) => line.name)).toEqual([name]);
        expect(formatAed(lines[0].lineTotalFils)).toBe(formatAed(product.unitPriceFils));
        await cartPage.expectSubtotal(product.unitPriceFils);
      });

      await test.step('6. Come back in a new tab: wishlist and cart are still there', async () => {
        const newTab = await context.newPage();
        const wishlistInNewTab = new WishlistPage(newTab);
        await wishlistInNewTab.goto();
        await wishlistInNewTab.expectProducts([name]);
        const cartInNewTab = new CartPage(newTab);
        await cartInNewTab.goto();
        await cartInNewTab.expectContains(name);
        await cartInNewTab.expectSubtotal(product.unitPriceFils);
      });
    },
  );
});
