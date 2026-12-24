import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { ProductListing } from '../components/ProductListing';

/**
 * Wishlist: /wishlist
 *
 * The store keeps the wishlist in the browser (localStorage), not in the customer account, so
 * a guest can use it and it does not follow a signed-in customer to another device.
 */
export class WishlistPage extends BasePage {
  private readonly heading: Locator;
  private readonly listing: ProductListing;

  constructor(page: Page) {
    super(page);
    this.heading = this.main.getByRole('heading', { name: 'Your Wishlist', level: 1 });
    this.listing = new ProductListing(this.main);
  }

  /** Open the wishlist directly. */
  async goto(): Promise<void> {
    await this.open('/wishlist');
    await expect(this.heading).toBeVisible();
  }

  /** Assert the wishlist holds exactly these products, in any order. */
  async expectProducts(names: string[]): Promise<void> {
    await expect(this.heading).toBeVisible();
    await expect
      .poll(async () => (await this.listing.productNames()).sort(), { message: 'products on the wishlist' })
      .toEqual([...names].sort());
  }

  /** True when the page labels a saved product "Out of Stock". */
  async showsOutOfStock(): Promise<boolean> {
    return (await this.main.getByText('Out of Stock', { exact: true }).filter({ visible: true }).count()) > 0;
  }

  /** Open a saved product's page from the wishlist. */
  async openProduct(name: string): Promise<void> {
    await this.listing.titleLink(name).click();
  }
}
