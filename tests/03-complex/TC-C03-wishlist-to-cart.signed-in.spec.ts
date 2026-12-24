import { test, expect } from '../../src/fixtures/test';
import { env } from '../../config/env';
import { moveFromWishlistToCart, type AddedProduct } from '../../src/flows/shopper';
import { formatAed } from '../../src/utils/money';
import catalog from '../../test-data/catalog.json';

/**
 * TC-C03 | Wishlist to cart, and it is still there later (signed-in test)
 * Level: Complex | Priority: P2 | Pack: regression
 *
 * Objective
 *   Prove a signed-in shopper keeps the wishlist and the cart after signing out and in again.
 *
 * Preconditions
 *   PETSHOP_USER_PHONE and PETSHOP_USER_PASSWORD are set in .env. Without them it is SKIPPED.
 *   Empty wishlist and cart. The store keeps both per browser, so a new session starts empty.
 *
 * Test data
 *   catalog.json > productCandidates
 *
 * Steps
 *   1. Sign in with mobile number and password.
 *   2. Open an in-stock product and add it to the wishlist.
 *   3. Open the wishlist from the header.
 *   4. Open the product from the wishlist and add it to the cart.
 *   5. Open the cart.
 *   6. Sign out, sign in again, and open the wishlist and the cart.
 *
 * Expected result
 *   1. The account page opens and offers "Sign Out".
 *   2. The header's wishlist count is 1.
 *   3. The wishlist holds exactly that product.
 *   5. The product is in the cart at the price of its product page.
 *   6. After sign-out the account page asks for sign-in. After signing in again, the product is
 *      still on the wishlist and in the cart, at the same price.
 */

// A trace records everything typed, including the password. Playwright only allows this
// setting for a whole file, which is why the signed-in test is not in the guest test's file.
test.use({ trace: 'off' });

test.describe('TC-C03 Wishlist to cart', () => {
  test(
    'signed in: wishlist and cart survive signing out and in again',
    { tag: ['@regression', '@P2', '@complex', '@account'] },
    async ({ accountPage, productPage, wishlistPage, cartPage }) => {
      const { phone, password } = env.account;
      test.skip(!phone || !password, 'No test account: set PETSHOP_USER_PHONE and PETSHOP_USER_PASSWORD in .env');
      let name = '';
      let product: AddedProduct;

      await test.step('1. Sign in', async () => {
        await accountPage.signIn(phone, password);
      });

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

      await test.step('6. Sign out and in again: wishlist and cart are still there', async () => {
        await accountPage.signOut();
        await accountPage.signIn(phone, password);
        await wishlistPage.goto();
        await wishlistPage.expectProducts([name]);
        await cartPage.goto();
        await cartPage.expectContains(name);
        await cartPage.expectSubtotal(product.unitPriceFils);
      });
    },
  );
});
