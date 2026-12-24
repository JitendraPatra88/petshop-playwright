# Bugs and odd behaviour seen on thepetshop.com

Seen on 23 and 24 Dec 2026 while building the suite, on desktop Chromium (1440×900), Pixel 7 emulation and Firefox. **None were reported to the store**, as the brief asks.

## The ones that matter most

| ID | Severity | What happens | How to reproduce | How the suite handles it |
|---|---|---|---|---|
| BUG-01 | **High** | **"Price: Low - High" does not sort by the displayed price.** Items at AED 219 and AED 345 are listed before items at AED 49. | Cat > Dry Food → Sort by → Price: Low - High. Read the prices from top to bottom. | Not automated. Found while exploring. |
| BUG-13 | **High** | **The wishlist shows products as "Out of Stock" / "Sold out" when they can be bought.** All 3 products tried had an enabled Add To Cart on their own page. The wishlist offers no way to add them, so saved items look unavailable. | As a guest with no location set, add `/products/whiskas-adult-ocean-fish-dry-cat-food` to the wishlist. Open `/wishlist`, then the product. | TC-C03 adds the product from its own page and notes the defect in the report. |
| BUG-12 | Medium | **The cart quantity briefly jumps back after a change.** The page shows the new quantity, then the old one, then the new one again. A click in that gap is calculated from the old number: pressing − at 3 left 1 in the cart, not 2. | In the cart press + twice, then − straight away, on a slow connection. Timing-dependent; captured once in a trace. | Cart steps wait until the page has refreshed its data (`BasePage.withCartMutation`). |
| BUG-03 | Medium | **Nosto's cart sync fails.** It calls the old endpoint `/cart/update.js`, which returns HTTP 500 on this store. Recommendations probably ignore the cart. | Browse with items in the cart and watch the console. Intermittent. | Allowlisted in `console-allowlist.json`; listed on TC-S01 when it occurs. |
| BUG-07 | Medium | **"Minified React error #421"**: part of the page received an update before it was ready. That section can be slow to respond. | Load the homepage with third-party scripts on. Intermittent. | Allowlisted in `console-allowlist.json`. |

## Accessibility

| ID | Severity | What happens | How to reproduce | How the suite handles it |
|---|---|---|---|---|
| A11Y | Medium | On the homepage, axe reports critical `button-name` failures (search button, quick-add buttons), and serious `label-content-name-mismatch` and `color-contrast` failures. Many images are named "Strapi Image". | Run axe on `/`. | `A11Y-homepage.spec.ts` fails only on new critical rules. Full results are in the report. |
| BUG-08 | Medium | On products with "Repeat & Save", the price, an unlabelled quantity field and Add To Cart all sit **inside another button**. This is invalid HTML, and screen readers announce it badly. | Open `/products/royal-canin-sterilised-37-adult-dry-cat-food`. | `ProductPage` supports both page templates. |
| BUG-11 | Medium | The wishlist heart is hidden from assistive technology (`aria-hidden="true"`) and is not a button, so screen-reader and keyboard users cannot save a product. | Inspect the heart on any product page. | `ProductPage` finds it by its title, "Add to Wishlist". |
| BUG-05 | Low | The Close button of the "Select your location…" tooltip is 0 px high, because its icon is drawn outside it. | Inspect the button in the header tooltip. | The `dismissInterruptions` fixture closes it. |

## Minor

| ID | Severity | What happens | How to reproduce | How the suite handles it |
|---|---|---|---|---|
| BUG-02 | Low | The privacy-consent call (`/api/unstable/graphql.json`) returns 401 for every guest on every page. | Open any page with DevTools. | Allowlisted in `console-allowlist.json`. |
| BUG-04 | Low | On mobile, a brand filter works but its checkbox stays unticked until the page is reloaded. | Pixel 7: Cat Dry Food → Filter → Hill's Science Plan. | TC-M02 notes it on mobile, and checks the tick on desktop. |
| BUG-06 | Low | The mobile footer has no Terms of use, Privacy Policy or Site Map links. | Pixel 7: scroll to the homepage footer. | TC-S01 notes it on mobile. |
| BUG-09 | Low | The "Deliver to" search can stay stuck on suggestions for a half-typed place. | Type "Dubai Marina" quickly. | `LocationPicker` re-triggers the search, as a user would. |
| BUG-10 | Low | "Buy Together" first shows an empty box with "AED 0.00". | Open a product with a bundle on a slow connection. | `ProductPage.readBundleOffer` waits for the real offer. |

## Observations (not defects)

- **The wishlist is stored in the browser, not in the account.** A signed-in customer will not see it on another device. This may be intended, but it is worth asking the product owner.
- **Timed marketing pop-ups** (MoEngage) cover the page and intercept clicks, so the suite blocks them. Set `BLOCK_THIRD_PARTY=false` to run with them.
- **Automation was not blocked.** No CAPTCHA, bot wall or rate limit was seen with up to 3 tests at a time.
- **There are no `data-testid` attributes.** Adding `product-card`, `product-price` and `cart-line` would make UI tests cheaper and more stable.
