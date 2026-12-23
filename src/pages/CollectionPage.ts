import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { ProductListing } from '../components/ProductListing';

/** Category / brand / deals listing: /collections/<handle> */
export class CollectionPage extends BasePage {
  readonly heading: Locator;
  readonly listing: ProductListing;
  /**
   * Headless-UI menu button. Desktop: named after the active option ("Relevance",
   * "Price: Low - High"...). Mobile: always named "Sort by".
   */
  readonly sortButton: Locator;
  /** Mobile only: the facet sidebar collapses behind this button (accessible name "Filters Filter"). */
  readonly openFiltersButton: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = this.main.getByRole('heading', { level: 1 });
    this.listing = new ProductListing(this.main);
    this.sortButton = this.main
      .getByRole('button', { name: /^Sort by$|Relevance|Bestsellers|Price: (Low|High)/ })
      .filter({ visible: true })
      .first();
    this.openFiltersButton = page.getByRole('button', { name: /^Filters?( Filter)?$/ }).filter({ visible: true }).first();
  }

  async goto(path: string): Promise<void> {
    await this.open(path);
    await expect(this.heading).toBeVisible();
  }

  async expectHeading(text: string): Promise<void> {
    await expect(this.heading).toHaveText(text);
  }

  /**
   * Drill into a sub-category from the page's own category navigation.
   * Excludes facet links ("?filter.") that can share the same visible name.
   */
  async openSubCategory(name: string): Promise<void> {
    const link = this.main
      .getByRole('link', { name, exact: true })
      .and(this.page.locator(':not([href*="filter."])'))
      .filter({ visible: true })
      .first();
    await link.click();
  }

  /** Brand facet: a link wrapping a checkbox, plus a product count, e.g. "Acana (8)". */
  brandFacet(brand: string): Locator {
    return this.page.getByRole('link', { name: brand, exact: true }).filter({ visible: true }).first();
  }

  async brandFacetCount(brand: string): Promise<number> {
    const text = await this.brandFacet(brand).innerText();
    return Number.parseInt(text.match(/\((\d+)\)/)?.[1] ?? 'NaN', 10);
  }

  async revealFilters(): Promise<void> {
    if (this.isMobileLayout() && (await this.openFiltersButton.isVisible())) {
      await this.openFiltersButton.click();
    }
  }

  async filterByBrand(brand: string): Promise<void> {
    await this.brandFacet(brand).click();
    await expect(this.page).toHaveURL(/filter\.productVendor=/);
  }

  async expectBrandFilterApplied(brand: string): Promise<void> {
    await expect(this.page.getByRole('checkbox', { name: brand, exact: true }).filter({ visible: true }).first()).toBeChecked();
  }

  async sortBy(option: string): Promise<void> {
    await this.sortButton.click();
    await this.page.getByRole('menuitem', { name: option, exact: true }).click();
    await expect(this.page.getByRole('menuitem')).toHaveCount(0);
    if (!this.isMobileLayout()) await expect(this.sortButton).toHaveAccessibleName(option);
  }
}
