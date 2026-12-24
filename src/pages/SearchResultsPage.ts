import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { ProductListing } from '../components/ProductListing';

/** Search results: /search?q=<term> */
export class SearchResultsPage extends BasePage {
  readonly listing: ProductListing;
  private readonly heading: Locator;

  constructor(page: Page) {
    super(page);
    this.listing = new ProductListing(this.main);
    this.heading = this.main.getByRole('heading', { name: /Search results for/i });
  }

  /** Assert the results page is open for the given term. */
  async expectResultsFor(term: string): Promise<void> {
    await expect(this.page).toHaveURL(/\/search\?/);
    await expect(this.heading).toContainText(term);
  }
}
