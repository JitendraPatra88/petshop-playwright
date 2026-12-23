import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

export class HomePage extends BasePage {
  /** CMS-driven merchandising links (banners, deal tiles) into collections. */
  readonly collectionLinks: Locator;
  /** Section titles (e.g. "Top Brands"); text is seasonal, so only the count is asserted. */
  readonly sectionHeadings: Locator;
  readonly footer: Locator;
  readonly footerCategoryNav: Locator;

  constructor(page: Page) {
    super(page);
    // Carousels render desktop and mobile copies; only count what the shopper can see.
    this.collectionLinks = this.main.locator('a[href*="collections/"]').filter({ visible: true });
    this.sectionHeadings = this.main.getByRole('heading', { level: 3 });
    this.footer = page.getByRole('contentinfo');
    this.footerCategoryNav = this.footer.getByRole('navigation').filter({
      has: page.getByRole('link', { name: 'Cats' }),
    });
  }

  async goto(): Promise<void> {
    await this.open('/');
  }

  async expectCoreLayout(): Promise<void> {
    await this.expectPageTitle(/The PetShop/i);
    await expect(this.header.logo).toBeVisible();
    await expect(this.header.searchBox).toBeVisible();
    await expect(this.header.deliveryLocationButton).toBeVisible();
    await expect(this.header.cartLink).toBeVisible();
    await expect(this.main).toBeVisible();
  }
}
