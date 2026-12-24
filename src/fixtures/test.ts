import { test as base, expect } from '@playwright/test';
import { env } from '../../config/env';
import consoleAllowlist from '../../test-data/console-allowlist.json';
import thirdParties from '../../test-data/third-party-blocklist.json';
import { LocationPicker } from '../components/LocationPicker';
import { AccountPage } from '../pages/AccountPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { CollectionPage } from '../pages/CollectionPage';
import { HomePage } from '../pages/HomePage';
import { ProductPage } from '../pages/ProductPage';
import { SearchResultsPage } from '../pages/SearchResultsPage';
import { WishlistPage } from '../pages/WishlistPage';

/**
 * The suite's own `test`. Every spec imports `test` and `expect` from here, not from
 * '@playwright/test', and so gets:
 *
 *  - page objects, created on demand: a test only pays for the ones it names
 *  - three AUTO fixtures that protect every test without being asked for:
 *      orderSafetyNet, quietThirdParties, dismissInterruptions
 *  - consoleMonitor, for the tests that ask for it
 */

/** One console error or uncaught exception. */
export interface ConsoleIssue {
  type: 'console.error' | 'pageerror';
  text: string;
  url: string;
}

/** Collects console errors and uncaught exceptions while a test runs. */
export interface ConsoleMonitor {
  /** Issues seen so far that test-data/console-allowlist.json does not explain. */
  unexpected(): ConsoleIssue[];
}

interface Fixtures {
  homePage: HomePage;
  collectionPage: CollectionPage;
  searchResultsPage: SearchResultsPage;
  productPage: ProductPage;
  wishlistPage: WishlistPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  accountPage: AccountPage;
  locationPicker: LocationPicker;
  consoleMonitor: ConsoleMonitor;
  orderSafetyNet: void;
  quietThirdParties: void;
  dismissInterruptions: void;
}

/** Any URL on a blocked host or one of its subdomains. */
const BLOCKED_HOSTS = new RegExp(`^https?://([^/]*\\.)?(${thirdParties.hosts.join('|')})`, 'i');

/** Checkout calls that would turn a cart into a real order. */
const ORDER_SUBMISSION =
  /SubmitForCompletion|SubmitPayment|CompleteCheckout|PollForReceipt|\/processing|\/complete\b/i;

/** The allowlist with its patterns compiled once. */
const ALLOWED_ISSUES = consoleAllowlist.allowed.map((entry) => ({ ...entry, regex: new RegExp(entry.pattern, 'i') }));

/** The allowlist entry that explains an issue, if there is one. */
const explanationFor = (issue: ConsoleIssue) =>
  ALLOWED_ISSUES.find(({ regex }) => regex.test(`${issue.text} ${issue.url}`));

export const test = base.extend<Fixtures>({
  /**
   * AUTO. Guarantees at network level that no order or payment is ever submitted, even if a
   * test clicks the wrong button. A blocked call is recorded on the test in the report.
   */
  orderSafetyNet: [
    async ({ context }, use, testInfo) => {
      await context.route(/checkouts?\//i, async (route) => {
        const request = route.request();
        const isSubmission =
          request.method() !== 'GET' && ORDER_SUBMISSION.test(`${request.url()} ${request.postData() ?? ''}`);
        if (!isSubmission) return route.fallback();
        testInfo.annotations.push({ type: 'safety-net', description: `Blocked order submission: ${request.url()}` });
        return route.abort('blockedbyclient');
      });
      await use();
    },
    { auto: true },
  ],

  /**
   * AUTO. Answers marketing pop-up services with an empty page. Their timed overlays cover the
   * page and intercept clicks mid-test. Turn off with BLOCK_THIRD_PARTY=false.
   */
  quietThirdParties: [
    async ({ context }, use) => {
      if (env.blockThirdParty) {
        await context.route(BLOCKED_HOSTS, (route) =>
          route.fulfill({ status: 200, contentType: 'text/plain', body: '' }),
        );
      }
      await use();
    },
    { auto: true },
  ],

  /**
   * AUTO. Closes the store's first-visit tooltip ("Select your location to see if 60 minute
   * delivery is available in your area."), which can cover page content. Playwright calls the
   * handler only when the tooltip is in the way of an action, so tests never mention it.
   */
  dismissInterruptions: [
    async ({ page }, use) => {
      const closeButton = page.getByRole('button', { name: 'Close' });
      const tooltip = page
        .locator('div')
        .filter({ has: page.getByText('Select your location to see if 60 minute delivery is available in your area.') })
        .filter({ has: closeButton })
        .filter({ visible: true })
        .last();
      await page.addLocatorHandler(tooltip, async (visibleTooltip) => {
        // BUG-05: the Close button is 0 px high, so a normal click is impossible.
        await visibleTooltip.getByRole('button', { name: 'Close' }).dispatchEvent('click');
      });
      await use();
    },
    { auto: true },
  ],

  /**
   * ON REQUEST. Records console errors and uncaught exceptions from the first navigation on.
   * After the test, everything seen is attached to the report, including the allowlisted
   * issues: a known bug that fired is listed as an annotation rather than hidden.
   */
  consoleMonitor: async ({ page }, use, testInfo) => {
    const issues: ConsoleIssue[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') {
        issues.push({ type: 'console.error', text: message.text(), url: message.location().url });
      }
    });
    page.on('pageerror', (error) => {
      issues.push({ type: 'pageerror', text: `${error.name}: ${error.message}`, url: page.url() });
    });

    await use({ unexpected: () => issues.filter((issue) => !explanationFor(issue)) });

    if (issues.length === 0) return;
    const explained = issues.map((issue) => ({ ...issue, allowedBecause: explanationFor(issue)?.reason ?? null }));
    await testInfo.attach('console-issues.json', {
      body: JSON.stringify(explained, null, 2),
      contentType: 'application/json',
    });
    const knownBugs = new Set(issues.map((issue) => explanationFor(issue)?.bug).filter(Boolean));
    if (knownBugs.size > 0) {
      testInfo.annotations.push({
        type: 'known-console-errors',
        description: `seen this run: ${[...knownBugs].join(', ')}`,
      });
    }
  },

  // Page objects: one per page type, bound to the test's own page.
  homePage: async ({ page }, use) => use(new HomePage(page)),
  collectionPage: async ({ page }, use) => use(new CollectionPage(page)),
  searchResultsPage: async ({ page }, use) => use(new SearchResultsPage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  wishlistPage: async ({ page }, use) => use(new WishlistPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),
  accountPage: async ({ page }, use) => use(new AccountPage(page)),
  locationPicker: async ({ page }, use) => use(new LocationPicker(page)),
});

export { expect };
