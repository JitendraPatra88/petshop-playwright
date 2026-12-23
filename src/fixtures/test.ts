import { test as base, expect, type Page } from '@playwright/test';
import { HomePage } from '../pages/HomePage';
import { CollectionPage } from '../pages/CollectionPage';
import { SearchResultsPage } from '../pages/SearchResultsPage';
import { ProductPage } from '../pages/ProductPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { LocationPicker } from '../components/LocationPicker';
import allowlist from '../../test-data/console-allowlist.json';
import thirdParty from '../../test-data/third-party-blocklist.json';
import { env } from '../../config/env';

export interface ConsoleIssue {
  type: 'console.error' | 'pageerror';
  text: string;
  url: string;
}

export interface ConsoleMonitor {
  /** Everything captured so far. */
  all(): ConsoleIssue[];
  /** Only issues NOT explained by test-data/console-allowlist.json. */
  unexpected(): ConsoleIssue[];
}

type Fixtures = {
  homePage: HomePage;
  collectionPage: CollectionPage;
  searchResultsPage: SearchResultsPage;
  productPage: ProductPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  locationPicker: LocationPicker;
  consoleMonitor: ConsoleMonitor;
  orderSafetyNet: void;
  quietThirdParties: void;
  dismissInterruptions: void;
};

const BLOCKED_HOSTS = new RegExp(`^https?://([^/]*\\.)?(${thirdParty.hosts.join('|')})`, 'i');

const ALLOWED = allowlist.allowed.map((entry) => new RegExp(entry.pattern, 'i'));

/** Requests that would turn a checkout into a real order. Never allowed out. */
const ORDER_SUBMISSION = /SubmitForCompletion|SubmitPayment|CompleteCheckout|PollForReceipt|\/processing|\/complete\b/i;

export const test = base.extend<Fixtures>({
  /**
   * AUTO fixture, applies to every test: a network-level guarantee that no
   * order or payment is ever submitted, even if a future test (or a live-change
   * during the interview) clicks the wrong button.
   */
  orderSafetyNet: [
    async ({ context }, use, testInfo) => {
      await context.route(/checkouts?\//i, async (route) => {
        const request = route.request();
        const fingerprint = `${request.url()} ${request.postData() ?? ''}`;
        if (request.method() !== 'GET' && ORDER_SUBMISSION.test(fingerprint)) {
          testInfo.annotations.push({ type: 'safety-net', description: `Blocked order submission: ${request.url()}` });
          await route.abort('blockedbyclient');
          return;
        }
        await route.fallback();
      });
      await use();
    },
    { auto: true },
  ],

  /**
   * AUTO fixture: stub third-party marketing pop-up services (see
   * test-data/third-party-blocklist.json). They show time-based overlays that
   * intercept clicks and are not part of any journey under test.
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
   * AUTO fixture: first-party interruptions that can appear at any moment.
   * Playwright runs a locator handler only when the overlay actually blocks an
   * action, so tests stay linear and nothing is dismissed "just in case".
   */
  dismissInterruptions: [
    async ({ page }, use) => {
      // First-visit coach-mark under the header: "Select your location to see if 60 minute
      // delivery is available in your area." On mobile it overlays page content.
      const tipText = page.getByText('Select your location to see if 60 minute delivery is available in your area.');
      const locationTip = page
        .locator('div')
        .filter({ has: tipText })
        .filter({ has: page.getByRole('button', { name: 'Close' }) })
        .filter({ visible: true })
        .last();
      await page.addLocatorHandler(locationTip, async (tip) => {
        // The "Close" button has a 0px-high box (its X icon is absolutely positioned outside it,
        // logged as BUG-05), so an actionability-checked click is impossible; dispatch the click.
        await tip.getByRole('button', { name: 'Close' }).dispatchEvent('click');
      });
      await use();
    },
    { auto: true },
  ],

  consoleMonitor: async ({ page }, use, testInfo) => {
    const issues: ConsoleIssue[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        issues.push({ type: 'console.error', text: msg.text(), url: msg.location().url ?? '' });
      }
    });
    page.on('pageerror', (error) => {
      issues.push({ type: 'pageerror', text: `${error.name}: ${error.message}`, url: page.url() });
    });
    const matchOf = (issue: ConsoleIssue) =>
      allowlist.allowed.find((_, i) => ALLOWED[i].test(`${issue.text} ${issue.url}`));
    await use({
      all: () => [...issues],
      unexpected: () => issues.filter((issue) => !matchOf(issue)),
    });
    if (issues.length) {
      await testInfo.attach('console-issues.json', {
        body: JSON.stringify(issues.map((i) => ({ ...i, allowedBecause: matchOf(i)?.reason ?? null })), null, 2),
        contentType: 'application/json',
      });
      // Quarantined is not invisible: list every known bug that fired in this run.
      const seenBugs = [...new Set(issues.map((i) => matchOf(i)?.bug).filter((b): b is string => !!b))];
      if (seenBugs.length) {
        testInfo.annotations.push({ type: 'known-console-errors', description: `seen this run: ${seenBugs.join(', ')}` });
      }
    }
  },

  homePage: async ({ page }, use) => use(new HomePage(page)),
  collectionPage: async ({ page }, use) => use(new CollectionPage(page)),
  searchResultsPage: async ({ page }, use) => use(new SearchResultsPage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),
  locationPicker: async ({ page }, use) => use(new LocationPicker(page)),
});

export { expect };
export type { Page };
