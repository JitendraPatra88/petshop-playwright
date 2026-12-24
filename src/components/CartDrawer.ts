import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Panel shown after Add To Cart (dialog "Item added to your shopping cart!").
 *
 * Desktop renders a slide-over with a title; mobile renders a bottom sheet without one.
 * The dialog root itself is a zero-size wrapper that Playwright reports as hidden, so
 * "open" is asserted on the "View cart" link, which both layouts show.
 */
export class CartDrawer {
  private readonly dialog: Locator;
  private readonly viewCartLink: Locator;

  constructor(page: Page) {
    this.dialog = page.getByRole('dialog', { name: /added to your shopping cart/i });
    this.viewCartLink = this.dialog.getByRole('link', { name: /View cart/i });
  }

  /** Assert the drawer is open. */
  async expectOpen(): Promise<void> {
    await expect(this.viewCartLink).toBeVisible();
  }

  /** Assert the drawer is open and lists the given product. */
  async expectOpenWith(productName: string): Promise<void> {
    await this.expectOpen();
    await expect(this.dialog.getByRole('link', { name: productName, exact: true }).first()).toBeVisible();
  }

  /** Follow "View cart" to the cart page. */
  async goToCart(): Promise<void> {
    await this.viewCartLink.click();
  }
}
