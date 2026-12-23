import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { ProductListing } from '../components/ProductListing';

/** /search?query=... */
export class SearchResultsPage extends BasePage {
  readonly heading: Locator;
  readonly listing: ProductListing;

  constructor(page: Page) {
    super(page);
    this.heading = this.main.getByRole('heading', { name: /Search results for/i });
    this.listing = new ProductListing(this.main);
  }

  async expectResultsFor(term: string): Promise<void> {
    await expect(this.page).toHaveURL(/\/search\?/);
    await expect(this.heading).toContainText(term);
  }
}
