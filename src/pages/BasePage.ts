import { expect, type Locator, type Page } from '@playwright/test';
import { Header } from '../components/Header';

/**
 * Shared behaviour for every storefront page.
 *
 * Locator policy for this suite (the site ships no data-testid attributes):
 *   1. ARIA role + accessible name   (getByRole)
 *   2. Label / placeholder / text    (getByLabel, getByText)
 *   3. Stable URL contracts          (a[href*="/products/"]) only where no role/name exists,
 *      always wrapped in a named method so a test never sees a raw selector.
 */
export abstract class BasePage {
  readonly header: Header;
  readonly main: Locator;

  constructor(readonly page: Page) {
    this.header = new Header(page);
    this.main = page.getByRole('main');
  }

  /**
   * Navigate and wait for the 'load' event. The storefront is a React (Hydrogen)
   * app: clicking before hydration silently does nothing, and 'load' is the
   * cheapest reliable signal that bundles have executed.
   */
  protected async open(path: string): Promise<void> {
    await this.page.goto(path, { waitUntil: 'load' });
  }

  /**
   * Run a cart-changing UI action and wait for the server to confirm it.
   *
   * Hydrogen updates the cart UI optimistically: the drawer and counters change
   * before POST /cart.data completes. Navigating away at that moment aborts the
   * request and the item silently never reaches the cart. Waiting on the real
   * response removes that race without any fixed sleep.
   */
  async withCartMutation(action: () => Promise<void>): Promise<void> {
    const confirmed = this.page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/cart.data' &&
        response.ok(),
      { timeout: 30_000 },
    );
    await action();
    await confirmed;
  }

  async expectPageTitle(pattern: RegExp): Promise<void> {
    await expect(this.page).toHaveTitle(pattern);
  }

  /** True on the mobile project (hamburger layout). */
  isMobileLayout(): boolean {
    const width = this.page.viewportSize()?.width ?? 1440;
    return width < 1024;
  }
}
