import type { Locator, Page, Request } from '@playwright/test';
import { Header } from '../components/Header';

/** Cart actions a shopper triggers, as named in the body of POST /cart.data. */
const SHOPPER_CART_ACTION = /LinesAdd|LinesUpdate/;

/**
 * Behaviour shared by every page.
 *
 * Locator policy (the site ships no data-testid attributes):
 *   1. ARIA role + accessible name     getByRole
 *   2. Label, title or visible text    getByTitle, getByText
 *   3. A stable URL contract           a[href*="/products/"], only where the site offers no
 *                                      role or name, and always behind a named member so a
 *                                      test never contains a raw selector.
 */
export abstract class BasePage {
  readonly header: Header;
  protected readonly main: Locator;

  constructor(readonly page: Page) {
    this.header = new Header(page);
    this.main = page.getByRole('main');
  }

  /**
   * Navigate and wait for the 'load' event. The storefront is a React (Hydrogen) app: a click
   * before hydration silently does nothing, and 'load' is the cheapest reliable signal that
   * the scripts have run.
   */
  protected async open(path: string): Promise<void> {
    await this.page.goto(path, { waitUntil: 'load' });
  }

  /** Reload the current page, to prove that state is stored and not just painted. */
  async reload(): Promise<void> {
    await this.page.reload({ waitUntil: 'load' });
  }

  /**
   * True for the mobile layout (hamburger menu, filter drawer). 1024 px is the site's own
   * breakpoint between its two headers.
   */
  isMobileLayout(): boolean {
    const viewport = this.page.viewportSize();
    return viewport !== null && viewport.width < 1024;
  }

  /**
   * Run a UI action that changes the cart, and return once the page shows the saved result.
   *
   * The cart UI is optimistic: it paints the new state before the server has it. Two waits
   * make that safe, with no fixed sleep:
   *
   *  1. The shopper's OWN cart request succeeds. Leaving the page earlier aborts it and the
   *     item never reaches the cart. The action name matters: the store also sends background
   *     POSTs to the same URL (promotion re-pricing), which must not be mistaken for ours.
   *  2. The page then re-fetches its data (GET <current path>.data). Until that returns, the
   *     cart briefly shows the OLD quantity again (BUG-12), and a click in that gap would be
   *     calculated from the wrong number.
   */
  protected async withCartMutation(action: () => Promise<void>): Promise<void> {
    const timeout = 30_000;
    let saved = false;

    const mutation = this.page.waitForResponse(
      (response) => {
        const request = response.request();
        const isOurs = isCartPost(request) && SHOPPER_CART_ACTION.test(request.postData() ?? '');
        if (isOurs && response.ok()) saved = true;
        return saved;
      },
      { timeout },
    );
    // Only a refresh requested AFTER the save counts: an earlier one can carry old data.
    const refresh = this.page.waitForRequest((request) => saved && isPageDataRequest(request, this.page.url()), {
      timeout,
    });

    // Awaited together, so a failure in any of them is reported straight away.
    const [, refreshRequest] = await Promise.all([mutation, refresh, action()]);
    // response() resolves on the headers; finished() waits for the data itself.
    await (await refreshRequest.response())?.finished();
  }
}

/** POST /cart.data: every cart change, from the shopper or from the store itself. */
function isCartPost(request: Request): boolean {
  return request.method() === 'POST' && new URL(request.url()).pathname === '/cart.data';
}

/** GET <page path>.data: React Router re-loading the data of the page the shopper is on. */
function isPageDataRequest(request: Request, pageUrl: string): boolean {
  return request.method() === 'GET' && new URL(request.url()).pathname === `${new URL(pageUrl).pathname}.data`;
}
