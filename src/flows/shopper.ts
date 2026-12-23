import { expect } from '@playwright/test';
import type { ProductListing } from '../components/ProductListing';
import type { ProductPage } from '../pages/ProductPage';

export interface AddedProduct {
  name: string;
  unitPriceFils: number;
  path: string;
}

/**
 * Multi-page shopper actions reused by several journeys. Page objects describe
 * one page; flows describe what a shopper does across pages.
 */

/**
 * From a listing (search or category), open products in order until one can be
 * bought, then add it to the cart. Copes with sold-out items at the top of the
 * list without hard-coding a SKU.
 */
export async function addFirstPurchasableFromListing(
  listing: ProductListing,
  productPage: ProductPage,
  options: { excludeNames?: string[]; maxTries?: number } = {},
): Promise<AddedProduct> {
  const { excludeNames = [], maxTries = 5 } = options;
  await listing.expectHasProducts(1);
  const listingUrl = productPage.page.url();
  const names = (await listing.productNames()).filter((n) => !excludeNames.includes(n)).slice(0, maxTries);

  for (const candidate of names) {
    await listing.titleLink(candidate).click();
    // Client-side navigation: the listing's own <h1> is still on screen for a moment,
    // so wait for the URL and the product heading before judging purchasability.
    await expect(productPage.page).toHaveURL(/\/products\//);
    await expect(productPage.name).toHaveText(candidate);
    const purchasable = await productPage.addToCartButton
      .waitFor({ state: 'visible', timeout: 10_000 })
      .then(() => productPage.addToCartButton.isEnabled(), () => false);
    if (purchasable) {
      const name = await productPage.productName();
      const unitPriceFils = await productPage.currentPriceFils();
      await productPage.addToCart();
      return { name, unitPriceFils, path: new URL(productPage.page.url()).pathname };
    }
    await productPage.page.goto(listingUrl, { waitUntil: 'load' });
  }
  throw new Error(`No purchasable product among the first ${names.length} results at ${listingUrl}`);
}
