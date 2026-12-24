import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

/** Homepage: / */
export class HomePage extends BasePage {
  /** Merchandising links (banners, deal tiles) into collections. */
  readonly collectionLinks: Locator;
  /** Section titles such as "Top Brands". The text is seasonal, so tests only count them. */
  readonly sectionHeadings: Locator;
  readonly footer: Locator;
  readonly footerCatsLink: Locator;
  readonly footerTermsLink: Locator;
  readonly footerPrivacyLink: Locator;

  constructor(page: Page) {
    super(page);
    // Carousels render a desktop and a mobile copy: only count what the shopper can see.
    this.collectionLinks = this.main.locator('a[href*="collections/"]').filter({ visible: true });
    this.sectionHeadings = this.main.getByRole('heading', { level: 3 });
    this.footer = page.getByRole('contentinfo');
    this.footerCatsLink = this.footer.getByRole('navigation').getByRole('link', { name: 'Cats' }).first();
    this.footerTermsLink = this.footer.getByRole('link', { name: 'Terms of use' });
    this.footerPrivacyLink = this.footer.getByRole('link', { name: 'Privacy Policy' });
  }

  /** Open the homepage. */
  async goto(): Promise<void> {
    await this.open('/');
  }

  /** Assert the parts every shopper needs first: title, logo, search, delivery location, cart. */
  async expectCoreLayout(): Promise<void> {
    await expect(this.page).toHaveTitle(/The PetShop/i);
    await expect(this.header.logo).toBeVisible();
    await expect(this.header.searchBox).toBeVisible();
    await expect(this.header.deliveryLocationButton).toBeVisible();
    await expect(this.header.cartLink).toBeVisible();
    await expect(this.main).toBeVisible();
  }
}
