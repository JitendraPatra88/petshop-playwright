import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Site header (ARIA "banner"): logo, search, delivery location, wishlist and cart.
 *
 * The desktop and mobile headers are both in the DOM and only one is visible, so every
 * locator is filtered to the visible copy. That is what lets one class serve both layouts.
 */
export class Header {
  readonly logo: Locator;
  readonly searchBox: Locator;
  readonly wishlistLink: Locator;
  readonly cartLink: Locator;
  /** Reads "60-minute Delivery: Select your Location" at first, "Deliver to: <area>" after a choice. */
  readonly deliveryLocationButton: Locator;

  constructor(page: Page) {
    const banner = page.getByRole('banner').filter({ visible: true }).first();
    this.logo = banner.getByRole('link', { name: 'The Petshop' }).filter({ visible: true }).first();
    this.searchBox = page
      .getByRole('textbox', { name: 'What do you think your pet needs?' })
      .filter({ visible: true })
      .first();
    this.wishlistLink = page.getByRole('link', { name: 'Wishlist' }).filter({ visible: true }).first();
    // The cart icon's accessible name is only the item count, so the /cart URL is the stable contract.
    this.cartLink = page.locator('a[href="/cart"]').filter({ visible: true }).first();
    this.deliveryLocationButton = page
      .getByRole('button', { name: /60-minute Delivery|Deliver to/i })
      .filter({ visible: true })
      .first();
  }

  /** Search the store: type the term and press Enter, as a shopper would. */
  async search(term: string): Promise<void> {
    await this.searchBox.fill(term);
    await this.searchBox.press('Enter');
  }

  /** Assert the number on the cart icon (total units, not lines). */
  async expectCartCount(count: number): Promise<void> {
    await expect(this.cartLink).toHaveText(String(count));
  }

  /** Assert the number on the wishlist icon. */
  async expectWishlistCount(count: number): Promise<void> {
    await expect(this.wishlistLink).toHaveText(String(count));
  }

  /** Open the "Set your Delivery Location" dialog (see LocationPicker). */
  async openDeliveryLocationPicker(): Promise<void> {
    await this.deliveryLocationButton.click();
  }
}
