import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { ProductListing } from '../components/ProductListing';

/** Category, brand or deals listing: /collections/<handle> */
export class CollectionPage extends BasePage {
  readonly listing: ProductListing;
  private readonly heading: Locator;
  /** Mobile only: opens the drawer that holds the filters (accessible name "Filters Filter"). */
  private readonly openFiltersButton: Locator;

  constructor(page: Page) {
    super(page);
    this.listing = new ProductListing(this.main);
    this.heading = this.main.getByRole('heading', { level: 1 });
    this.openFiltersButton = page
      .getByRole('button', { name: /^Filters?( Filter)?$/ })
      .filter({ visible: true })
      .first();
  }

  /** Open a listing by path and wait for its heading. */
  async goto(path: string): Promise<void> {
    await this.open(path);
    await expect(this.heading).toBeVisible();
  }

  /** Assert which listing is open: its URL path and its heading. */
  async expectOpen(path: string, heading: string): Promise<void> {
    await expect(this.page).toHaveURL((url) => url.pathname === path);
    await expect(this.heading).toHaveText(heading);
  }

  /**
   * Drill into a sub-category from the page's own category navigation.
   * Filter links ("?filter.") can share the same visible name, so they are excluded.
   */
  async openSubCategory(name: string): Promise<void> {
    await this.main
      .getByRole('link', { name, exact: true })
      .and(this.page.locator(':not([href*="filter."])'))
      .filter({ visible: true })
      .first()
      .click();
  }

  /** Make the filters reachable: opens the filter drawer on mobile, does nothing on desktop. */
  async revealFilters(): Promise<void> {
    if (this.isMobileLayout()) await this.openFiltersButton.click();
  }

  /** Number of products the brand filter promises, e.g. 8 for "Acana (8)". */
  async brandFacetCount(brand: string): Promise<number> {
    const text = await this.brandFacet(brand).innerText();
    return Number.parseInt(text.match(/\((\d+)\)/)?.[1] ?? 'NaN', 10);
  }

  /** Apply a brand filter and wait until the URL carries it (so the result can be shared). */
  async filterByBrand(brand: string): Promise<void> {
    await this.brandFacet(brand).click();
    await expect(this.page).toHaveURL(/filter\.productVendor=/);
  }

  /** Assert the brand's checkbox is ticked, so the shopper can see that the filter is on. */
  async expectBrandFilterChecked(brand: string): Promise<void> {
    const checkbox = this.page.getByRole('checkbox', { name: brand, exact: true }).filter({ visible: true }).first();
    await expect(checkbox).toBeChecked();
  }

  /** A brand filter: a link wrapping a checkbox, followed by a product count. */
  private brandFacet(brand: string): Locator {
    return this.page.getByRole('link', { name: brand, exact: true }).filter({ visible: true }).first();
  }
}
