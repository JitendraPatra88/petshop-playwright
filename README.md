# petshop-testing

Playwright + TypeScript suite of 10 shopper journeys for **The PetShop** ([thepetshop.com](https://www.thepetshop.com)), a live UAE pet-supplies store that prices in AED.

| | |
|---|---|
| Journeys | 10: 3 simple, 3 medium, 4 complex. Plus one accessibility check (stretch item) |
| Browsers | Chromium desktop, mobile (Pixel 7) and Firefox desktop |
| Latest full run | Chromium, 24 Dec 2026, 16:43 UAE: **13 passed, 0 skipped, 0 failed, 0 flaky** in 2.4 min, with the [test account](#test-account) set up. Without it, 1 test is skipped. Mobile and Firefox have not been run since the suite was restructured on 24 Dec |
| Documents | [Test case sheet](docs/TEST_CASES.md) · [Approach note](docs/APPROACH.md) · [Bugs found](docs/BUGS.md) |

> **Safety:** the suite never places an order or submits payment. The checkout test stops at the payment step. See [Ground rules](#ground-rules-from-the-brief).

## Quick start (about 5 minutes)

You need **Node.js 20 or later** and Git.

```bash
git clone https://github.com/JitendraPatra88/petshop-playwright.git
cd petshop-playwright
npm ci                                   # install dependencies
npx playwright install chromium firefox  # install browsers (add --with-deps on Linux)
npm run test:chromium                    # run the full suite in Chromium
npm run report                           # open the HTML report
```

Every setting has a default, so no configuration is needed. To change one, run `cp .env.example .env` and edit the file.

## Commands

| Command | What it runs |
|---|---|
| `npm test` | Everything, on Chromium desktop and mobile |
| `npm run test:smoke` | The `@smoke` pack: S01, S02, S03, M01, M03, C01 |
| `npm run test:regression` | The `@regression` pack: all 10 journeys and the accessibility check |
| `npm run test:chromium` / `test:mobile` / `test:firefox` | Everything, on one browser |
| `npm run test:all-browsers` | Everything, on all three |
| `npm run test:headed` | Chromium with a visible browser, one test at a time. Good for a demo |
| `npm run test:debug` | Playwright Inspector |
| `npm run report` | Opens the last HTML report |
| `npm run typecheck` | TypeScript check, including unused code |

To run one case: `npx playwright test TC-C01 --project=chromium-desktop --headed`. To run by priority: `npx playwright test --grep "@P1"`.

## Project structure

```
├── playwright.config.ts          browsers, reporters, time limits, evidence on failure
├── config/env.ts                 the only file that reads environment variables
├── .env.example                  every setting, documented
├── test-data/                    all test data, as JSON
├── src/
│   ├── pages/                    page objects, one per page
│   │   ├── BasePage.ts           navigation, layout, waiting for cart changes
│   │   ├── HomePage.ts           SearchResultsPage.ts   CollectionPage.ts
│   │   ├── ProductPage.ts        CartPage.ts            CheckoutPage.ts
│   │   └── WishlistPage.ts       AccountPage.ts
│   ├── components/               parts that appear on several pages
│   │   ├── Header.ts             CartDrawer.ts          ProductListing.ts
│   │   └── LocationPicker.ts     SignInDialog.ts
│   ├── flows/shopper.ts          actions that span several pages
│   ├── fixtures/test.ts          the suite's own `test`: page objects + safety fixtures
│   └── utils/                    money, UAE store time, known-defect notes, unrecorded password entry
├── tests/                        numbered, so they run in this order
│   ├── 01-simple/                TC-S01  TC-S02  TC-S03
│   ├── 02-medium/                TC-M01  TC-M02  TC-M03
│   ├── 03-complex/               TC-C01  TC-C02  TC-C03  TC-C04
│   └── 04-stretch/               A11Y (accessibility)
├── docs/                         test cases, approach note, bugs
└── .github/workflows/            CI
```

**How the layers fit.** A test reads like the shopper's journey. It calls page objects (one page) or flows (several pages). Page objects own every locator, so a test never contains a selector, a URL or a data value.

**Locators**, in order of preference: ARIA role and name, then label, title or text, then a stable URL such as `a[href*="/products/"]` where the site offers nothing better. The site has no test IDs.

**Fixtures** in `src/fixtures/test.ts`. The first three protect every test automatically:

| Fixture | What it does |
|---|---|
| `orderSafetyNet` | Blocks any network call that would submit an order. This is the second defence: `CheckoutPage` has no method that clicks Pay now. |
| `quietThirdParties` | Blocks marketing pop-ups, which cover the page and intercept clicks. |
| `dismissInterruptions` | Closes the store's first-visit tooltip, only when it is in the way. |
| `consoleMonitor` | On request (TC-S01): collects console errors and attaches them to the report. |

## How it stays stable on a live store

| Problem | What the suite does |
|---|---|
| Prices and stock change daily | Stores no prices. Reads them from the page and checks that cart, checkout and product page agree. Skips sold-out products. |
| 60-minute delivery depends on the time | Uses UAE time. Checks 60-minute delivery inside service hours, and records what was shown outside them. |
| The cart paints a change before it is saved, then briefly shows the old quantity | Waits for the shopper's own cart request, and then for the page to refresh its data (`BasePage.withCartMutation`). |
| Decimal rounding | Calculates in whole fils (1 AED = 100 fils). |
| Desktop and mobile pages differ | One set of page objects, using only visible elements. |
| A pass can hide something | Each test notes what it saw (product, prices, store time, known defects) in the report. |

There is no `waitForTimeout` anywhere. Every wait is for a visible state or a network response.

## Reports and traces

- **HTML report:** `reports/html`, opened with `npm run report`. The latest full run is also in the repository root as `playwright-report-2026-12-24.zip`: unzip it and open `index.html`.
- **On failure:** a screenshot and a trace are saved and linked from the report. Video is off, because recording it made tests hang on a busy machine, and a trace already shows every action. Click the test, then **Traces**.
- **A trace of a passing test**, for a demo: add `--trace on` to any command.
- **For CI dashboards:** JUnit and JSON files in `reports/`.

## CI

[`.github/workflows/playwright.yml`](.github/workflows/playwright.yml) runs the smoke pack on every push and pull request, and the regression pack daily at 09:00 UAE, inside the 60-minute delivery window. Either can be started by hand. Only one pipeline runs at a time, so the live store never gets two. The type check runs first, and the HTML report is always uploaded.

GitHub's runners are outside the UAE, so the store may treat them differently from a local run.

## Flaky tests

- A test is retried once locally and twice in CI. A pass on retry is marked **flaky** in the report and treated as a defect in the suite, not as a pass.
- Fix the cause, not the symptom. Example: TC-M03 sometimes ended with the wrong quantity. The trace showed that the test had mistaken a background promotion request for its own, and then clicked while the page showed an old number. The wait was corrected and no retry was added.
- If a fix needs time, tag the test `@quarantine` with a ticket and an expiry date, and keep it out of the release gate.

Tests run in parallel, two at a time. That is deliberate: this is a production store.

## If the site blocks automation

It has not so far. If it does:

1. **Confirm it.** The trace shows a challenge page, or 403 or 429 responses.
2. **Do not evade it.** Ask the store to allow a test user agent or IP address, or for a staging site.
3. **Fall back.** Run the smoke pack from an allowed machine, and show the last good report.

## Ground rules from the brief

| Rule | How it is followed |
|---|---|
| Never order or pay | TC-C01 checks that the payment step is reached and stops. Order submission is also blocked at network level. |
| At most one test account | One is used, only by the signed-in test of TC-C03. See below. |
| No load, stress or security testing | Two tests at a time, no loops, one CI pipeline at a time. |
| Cope with real-world change | See [How it stays stable](#how-it-stays-stable-on-a-live-store). |

### Test account

One test account is used, by the signed-in test of TC-C03. The store signs customers in by mobile number, so it is identified by its number: `+91 ******4846`. The full number and the password are not in this repository.

Without the account that test is **skipped** and everything else still runs, including the guest test of TC-C03. To run it, copy `.env.example` to `.env` and set:

```
PETSHOP_USER_PHONE='+971 501234567'
PETSHOP_USER_PASSWORD='...'
```

Then run `npx playwright test TC-C03 --project=chromium-desktop`.

**The login never reaches a report.** Playwright normally records typed text, so this test types the login in a way that is not recorded, and keeps no trace. If it fails, you still get the error, the step and a screenshot.

Guest checkout types `qa.automation.guest@example.com`, which can never receive mail.

## Adding a test

1. Put its data in `test-data/`.
2. Create `tests/<level>/TC-xxx-name.spec.ts`, and copy the header comment from a neighbouring spec.
3. Import `test` from `src/fixtures/test`, and use the page objects it provides:

```ts
import { test } from '../../src/fixtures/test';

test('TC-M04 search shows several products', { tag: ['@regression', '@P2', '@medium'] }, async ({ homePage, searchResultsPage }) => {
  await homePage.goto();
  await homePage.header.search('Acana');
  await searchResultsPage.expectResultsFor('Acana');
  await searchResultsPage.listing.expectHasProducts(3);
});
```

For a new page, extend `BasePage`, keep its locators inside the class, and register it in `src/fixtures/test.ts`.
