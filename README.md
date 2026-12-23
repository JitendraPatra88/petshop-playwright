# petshop-testing

Playwright + TypeScript suite of 10 shopper journeys for **The PetShop** ([thepetshop.com](https://www.thepetshop.com)), a live UAE pet-supplies store that prices in AED.

| | |
|---|---|
| Journeys | 10 (3 simple, 3 medium, 4 complex), plus 2 extra checks (a known-defect detector and an accessibility ratchet) |
| Browsers | Chromium desktop, mobile (Pixel 7) and Firefox desktop |
| Latest full run | **39 / 39 passed** on 23 Dec 2026, 16:00 UAE: 13 tests × 3 projects, 0 retries, 0 flaky, 5.2 min, 2 workers |
| Docs | [Test case sheet](docs/TEST_CASES.md) · [Approach note](docs/APPROACH.md) · [Bugs found](docs/BUGS.md) |

> **Safety:** the suite never places an order or submits payment. The checkout test stops at the payment step. See [Ground rules](#ground-rules-from-the-brief).

---

## Quick start (about 5 minutes)

Prerequisites: **Node.js 20 or later** and Git.

```bash
git clone <this-repo> petshop-testing
cd petshop-testing
npm ci                                   # install dependencies
npx playwright install chromium firefox  # install browsers (add --with-deps on Linux)
npm test                                 # full suite: Chromium desktop + mobile
npm run report                           # open the HTML report
```

`.env` is optional because every setting has a default. To change one, run `cp .env.example .env` and edit the file.

## Commands

| Command | What it runs |
|---|---|
| `npm test` | All tests on `chromium-desktop` and `mobile-chrome` |
| `npm run test:smoke` | `@smoke` pack only: 6 journeys = 7 tests per project (about 1.5 min on 2 projects) |
| `npm run test:regression` | `@regression` pack (all 10 journeys + extra checks) |
| `npm run test:all-browsers` | All 3 projects, including Firefox (this produced the latest report) |
| `npm run test:chromium` / `test:mobile` / `test:firefox` | One project |
| `npm run test:headed` | Chromium, headed, 1 worker (good for a live demo) |
| `npm run test:debug` | Playwright Inspector |
| `npm run report` | Open the last HTML report |
| `npm run typecheck` | `tsc --noEmit` |

Filter further with Playwright flags, for example `npx playwright test --grep "@P1"` or `npx playwright test tests/complex/TC-C01-guest-checkout.spec.ts --headed`.

## Project structure

```
petshop-testing/
├── playwright.config.ts        # projects, reporters, timeouts, trace/screenshot/video policy
├── config/env.ts               # the ONLY place process.env is read (typed, with defaults)
├── .env.example                # every setting documented
├── test-data/                  # all test data, as JSON, outside the code
│   ├── catalog.json            #   categories, brands, search terms, candidate products
│   ├── delivery.json           #   locations + expected 60-min coverage, service hours
│   ├── checkout.json           #   dummy guest address, VAT rate
│   ├── console-allowlist.json  #   reviewed known console errors (each with a reason / bug id)
│   ├── third-party-blocklist.json  # marketing pop-up SDKs stubbed during tests
│   └── a11y-baseline.json      #   accessibility ratchet baseline
├── src/
│   ├── pages/                  # Page Objects: one per page type
│   │   ├── BasePage.ts         #   navigation, cart-mutation sync, layout detection
│   │   ├── HomePage.ts  CollectionPage.ts  SearchResultsPage.ts
│   │   ├── ProductPage.ts      #   buy box (2 templates), delivery options, bundle
│   │   ├── CartPage.ts         #   lines, quantity, summary maths, spend-tier nudge
│   │   └── CheckoutPage.ts     #   Shopify checkout (read-only: no submit method)
│   ├── components/             # widgets shared across pages
│   │   ├── Header.ts  LocationPicker.ts  CartDrawer.ts  SignInDialog.ts
│   │   └── ProductListing.ts   #   product grid used by category + search pages
│   ├── flows/shopper.ts        # multi-page shopper actions (e.g. add first purchasable)
│   ├── fixtures/test.ts        # custom `test`: page objects + auto safety fixtures
│   └── utils/                  # money (integer fils), store time (Asia/Dubai), known-defects
├── tests/
│   ├── simple/   TC-S01..S03
│   ├── medium/   TC-M01..M03
│   ├── complex/  TC-C01..C04
│   └── known-defects/  BUG-01 detector, A11Y ratchet
├── docs/                       # test case sheet, approach note, bug list
└── .github/workflows/playwright.yml   # CI
```

**Layers.** A test reads like the shopper's journey and calls **page objects** (one page) or **flows** (several pages). Page objects own every locator. Tests never contain a selector, a URL path or data values. **Fixtures** build the page objects and apply four auto-protections to every test:

| Auto fixture | Why |
|---|---|
| `orderSafetyNet` | Aborts any non-GET checkout request matching Shopify's order-completion operations. This is the second line of defence: `CheckoutPage` has no submit method at all. |
| `quietThirdParties` | Stubs MoEngage and Mouseflow. A MoEngage time-based pop-up was seen intercepting clicks mid-test. Turn it off with `BLOCK_THIRD_PARTY=false`. |
| `dismissInterruptions` | A Playwright *locator handler* closes the first-visit "Select your location…" coach-mark, but only when it actually blocks an action. |
| `consoleMonitor` (opt-in) | Collects console errors and uncaught exceptions. Attaches them to the report and reports which known bugs fired. |

## How the suite stays stable on a live store

| Real-world problem | How it is handled |
|---|---|
| Prices, stock and slots change daily | No stored prices. Expected values are read from the page and reconciled: cart vs PDP, checkout vs cart, discount vs advertised saving. `gotoFirstAvailable` and `addFirstPurchasableFromListing` skip sold-out items. |
| 60-minute delivery depends on time of day | Store time is computed in **Asia/Dubai** (the browser `timezoneId` is also Dubai). Inside the service window express is asserted; outside it, what was shown is recorded as an annotation instead of failing. |
| Optimistic cart UI (Hydrogen) | Cart actions wait for the real `POST /cart.data` response (`withCartMutation`). Without this, navigating right after "Add To Cart" lost the item. |
| Floating-point money | All arithmetic is in integer fils (`src/utils/money.ts`). |
| Async widgets (bundle, autocomplete) | Web-first waits for the *populated* state. The location autocomplete is re-triggered inside `expect().toPass()`, as a user would. |
| Desktop vs mobile DOM | Same page objects for both layouts: visible-only locators and name regexes that cover both variants. The site renders two headers, different button names and a drawer with no title on mobile. |
| Hidden failures | Annotations show what each run saw (product used, prices, nudge maths, store time, axe summary), so a green run can be audited in the report. |

No `waitForTimeout` anywhere: all waits are auto-waiting, web-first assertions, `expect.poll` or network events.

**Locator policy.** In order of preference: ARIA role + accessible name (`getByRole`), then label or text, then a stable URL contract (`a[href*="/products/"]`) only where the site offers no role or name. The site has no `data-testid`s. [BUGS.md](docs/BUGS.md) recommends adding them.

## Tags and packs

Tests are tagged with Playwright's `tag` option:

- `@smoke`: TC-S01, S02, S03, M01, M03, C01. The minimum proof that a customer can find, add and reach payment.
- `@regression`: every journey plus `@known-defect` and `@a11y`.
- `@P1` / `@P2` / `@P3`: priority. `@simple` / `@medium` / `@complex`: level.

## Reports, screenshots and traces

| Output | Where |
|---|---|
| HTML report | `reports/html/index.html` (`npm run report`) |
| Trace, screenshot and video | Kept **on failure** (and retry) under `test-results/`, and linked from the HTML report |
| JUnit / JSON | `reports/junit/results.xml`, `reports/json/results.json` (for CI dashboards) |

To open a trace: in the HTML report, click a test, then **Traces**. Or run `npx playwright show-trace test-results/<test>/trace.zip`. To get a trace for a passing test during a demo, run `npx playwright test <file> --trace on`.

## CI

[`.github/workflows/playwright.yml`](.github/workflows/playwright.yml):
- **push / pull_request** → `@smoke` on Chromium + mobile
- **nightly** (02:00 UAE) → `@regression`
- **manual** (`workflow_dispatch`) → choose the pack and projects
- a `concurrency` group ensures only one pipeline ever hits the live store at a time
- the type check runs first; the HTML report is always uploaded; traces are uploaded on failure; a JUnit summary is published as a check run

The pipeline has not been run on GitHub yet: the repository is not pushed. GitHub-hosted runners use US/EU IP addresses, and the store could geo-block or challenge them. See the next section.

## If the site blocks automation

There was no bot wall, CAPTCHA or rate limiting during development (2 workers, normal speed). If that changes:
1. **Confirm it.** The trace shows a challenge page or 403/429 responses. `consoleMonitor` and the network panel in the trace make this visible.
2. **Do not evade it.** Ask the store for an allowlisted test user-agent or IP, or a staging environment. Do not spoof fingerprints.
3. **Degrade gracefully.** Run the smoke pack from an allowlisted runner, and present the last good report (kept as a CI artifact for 14 days).

## Flaky-test policy

- Retries: `RETRIES=1` locally and 2 in CI. Any test that passes only on retry is labelled **flaky** in the report and treated as a defect in the suite, not as a pass.
- Fix the root cause. Every instability found while building this suite was traced and fixed at the source rather than retried: the optimistic cart race, a stale autocomplete, the bundle shell, and the two-header DOM. A sort check that passed for the wrong reason on Firefox was also caught by reading the run's annotations.
- If a fix needs time: tag the test `@quarantine` with a ticket and an expiry date, and exclude it from the gate. Never let it retry silently.

## Ground rules (from the brief)

| Rule | How it is honoured |
|---|---|
| Never place an order or pay | TC-C01 stops at the payment step: it asserts Payment is visible and Pay now is enabled with the right amount, and never clicks it. `CheckoutPage` has no submit method, and `orderSafetyNet` aborts completion requests. |
| At most one test account | **No account was created.** Sign-up requires a real UAE mobile number as well as an email, and guests cannot add to a wishlist. Inventing a phone number could message a real person. The wishlist journey is documented as deferred in [TEST_CASES.md](docs/TEST_CASES.md). |
| Guest checkout contact email | `qa.automation.guest@example.com` (an `example.com` address that can never receive mail). It is typed into the checkout form only; no order is submitted. |
| No load, stress or security testing | 2 workers, no loops, `concurrency` in CI, nightly runs during quiet hours. |
| Real-world variability | See "How the suite stays stable on a live store" above. |

## Extending the suite

New journey: add its data to `test-data/*.json` and create `tests/<level>/TC-xxx.spec.ts`. Import `test` from `src/fixtures/test`, use the page-object fixtures, and give it tags. For example:

```ts
import { test, expect } from '../../src/fixtures/test';

test('TC-M04 search shows a product count', { tag: ['@regression', '@P2', '@medium'] }, async ({ homePage, searchResultsPage }) => {
  await homePage.goto();
  await homePage.header.search('Acana');
  await searchResultsPage.expectResultsFor('Acana');
  await searchResultsPage.listing.expectHasProducts(3);
});
```

New page: extend `BasePage`, keep every locator inside the class, and register it in `src/fixtures/test.ts`.
