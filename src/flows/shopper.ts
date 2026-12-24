import { expect } from '@playwright/test';
import type { ProductListing } from '../components/ProductListing';
import type { ProductPage } from '../pages/ProductPage';
import type { WishlistPage } from '../pages/WishlistPage';
import { noteKnownDefect } from '../utils/known-defects';

/**
 * Shopper actions that span several pages and are reused by more than one journey.
 * A page object describes one page; a flow describes what a shopper does across pages.
 */

/** What was put in the cart, so later steps can check the cart against it. */
export interface AddedProduct {
  name: string;
  unitPriceFils: number;
}

/**
 * From a listing (search or category), open products in order until one can be bought, then
 * add it to the cart. Copes with sold-out items without naming a fixed product.
 *
 * @param listing     the grid the shopper is looking at
 * @param productPage page object used for each product that is opened
 * @returns the name and unit price shown on the product page
 */
export async function addFirstPurchasableFromListing(
  listing: ProductListing,
  productPage: ProductPage,
): Promise<AddedProduct> {
  const maxTries = 5;
  await listing.expectHasProducts();
  const listingUrl = productPage.page.url();
  const candidates = (await listing.productNames()).slice(0, maxTries);

  for (const candidate of candidates) {
    await listing.titleLink(candidate).click();
    // The listing's own <h1> stays on screen for a moment after the click, so wait for the
    // product's URL and name before judging whether it can be bought.
    await expect(productPage.page).toHaveURL(/\/products\//);
    await expect(productPage.name).toHaveText(candidate);
    if (await productPage.isPurchasable()) {
      const unitPriceFils = await productPage.currentPriceFils();
      await productPage.addToCart();
      return { name: candidate, unitPriceFils };
    }
    await productPage.page.goto(listingUrl, { waitUntil: 'load' });
  }
  throw new Error(`No purchasable product among the first ${candidates.length} results at ${listingUrl}`);
}

/**
 * From the open wishlist, open a saved product and add it to the cart on its own page.
 *
 * The wishlist cards should offer Add To Cart directly, but they label every product "Out of
 * Stock", even ones that can be bought (BUG-13). When that happens it is noted in the report.
 *
 * @returns the name and unit price shown on the product page
 */
export async function moveFromWishlistToCart(
  wishlistPage: WishlistPage,
  productPage: ProductPage,
  name: string,
): Promise<AddedProduct> {
  const labelledOutOfStock = await wishlistPage.showsOutOfStock();
  await wishlistPage.openProduct(name);
  await expect(productPage.name).toHaveText(name);
  const unitPriceFils = await productPage.currentPriceFils();
  await productPage.addToCart();
  if (labelledOutOfStock) {
    noteKnownDefect('BUG-13', `wishlist says "${name}" is out of stock, but it was just added to the cart`);
  }
  return { name, unitPriceFils };
}
