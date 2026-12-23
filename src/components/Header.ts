import { expect, type Locator, type Page } from '@playwright/test';

/** Site header (ARIA "banner"): logo, search, delivery location, wishlist, cart. */
export class Header {
  readonly banner: Locator;
  readonly logo: Locator;
  readonly searchBox: Locator;
  readonly wishlistLink: Locator;
  readonly cartLink: Locator;
  /**
   * Desktop label: "60-minute Delivery: Select your Location";
   * mobile label / after a choice: "Deliver to: <area>".
   */
  readonly deliveryLocationButton: Locator;

  constructor(private readonly page: Page) {
    // Desktop and mobile headers are both in the DOM; only one is visible.
    this.banner = page.getByRole('banner').filter({ visible: true }).first();
    this.logo = this.banner.getByRole('link', { name: 'The Petshop' }).filter({ visible: true }).first();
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

  async search(term: string): Promise<void> {
    await this.searchBox.fill(term);
    await this.searchBox.press('Enter');
  }

  async cartCount(): Promise<number> {
    const text = (await this.cartLink.innerText()).trim();
    return Number.parseInt(text.match(/\d+/)?.[0] ?? '0', 10);
  }

  async expectCartCount(count: number): Promise<void> {
    await expect(this.cartLink).toHaveText(new RegExp(`^\\s*${count}\\s*$`));
  }

  async openDeliveryLocationPicker(): Promise<void> {
    await this.deliveryLocationButton.click();
  }
}
