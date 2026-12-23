import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Panel shown after Add To Cart (dialog "Item added to your shopping cart!").
 *
 * Desktop renders a slide-over with a title heading; mobile renders a bottom
 * sheet WITHOUT that heading. The headless-UI dialog root itself is a zero-size
 * wrapper (reported as hidden), so "open" is asserted on the "View cart" link,
 * which both layouts show.
 */
export class CartDrawer {
  readonly dialog: Locator;
  readonly closeButton: Locator;
  readonly viewCartLink: Locator;

  constructor(page: Page) {
    this.dialog = page.getByRole('dialog', { name: /added to your shopping cart/i });
    this.closeButton = this.dialog.getByRole('button', { name: 'Close panel' });
    this.viewCartLink = this.dialog.getByRole('link', { name: /View cart/i });
  }

  async expectOpen(): Promise<void> {
    await expect(this.viewCartLink).toBeVisible();
  }

  async expectOpenWith(productName: string): Promise<void> {
    await this.expectOpen();
    await expect(this.dialog.getByRole('link', { name: productName, exact: true }).first()).toBeVisible();
  }

  async close(): Promise<void> {
    await this.closeButton.click();
    await expect(this.viewCartLink).toBeHidden();
  }

  async goToCart(): Promise<void> {
    await this.viewCartLink.click();
  }
}
