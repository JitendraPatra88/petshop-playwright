# Test case sheet: The PetShop (thepetshop.com, UAE)

10 shopper journeys: 3 simple, 3 medium, 4 complex, in the order they run. Each one is a spec file under `tests/`, and the header comment of that file repeats the objective, preconditions, steps and expected result.

- **Packs.** Smoke (`@smoke`) runs on every push. Regression (`@regression`) contains every case and runs daily.
- **Priority.** P1: customers cannot buy, or stop trusting the shop, if this breaks. P2: shopping gets worse, but there is a workaround.
- **Test data** is in `test-data/*.json`. Prices, stock and delivery slots are never stored; expected values are read from the live page during the run.

## Summary

| ID | Title | Level | Priority | Smoke | Regression |
|---|---|---|---|---|---|
| TC-S01 | Homepage health | Simple | P1 | Yes | Yes |
| TC-S02 | Browse Cat > Dry Food | Simple | P1 | Yes | Yes |
| TC-S03 | Product details page | Simple | P1 | Yes | Yes |
| TC-M01 | Search for a brand | Medium | P1 | Yes | Yes |
| TC-M02 | Filter a listing by brand | Medium | P2 | No | Yes |
| TC-M03 | Change quantity in the cart | Medium | P1 | Yes | Yes |
| TC-C01 | Guest checkout up to the payment step | Complex | P1 | Yes | Yes |
| TC-C02 | Switch delivery location: 60-minute vs standard | Complex | P1 | No | Yes |
| TC-C03 | Wishlist to cart, and it is still there later | Complex | P2 | No | Yes |
| TC-C04 | "Buy Together" bundle: discount maths | Complex | P2 | No | Yes |

## Simple

| ID | Preconditions | Steps | Test data | Expected result |
|---|---|---|---|---|
| **TC-S01** Homepage health | New browser session. | 1. Open the homepage.<br>2. Check the header.<br>3. Check the merchandising content.<br>4. Check the footer.<br>5. Check the browser console. | `homepage.json`: minimum number of links and sections.<br>`console-allowlist.json`: reviewed, known errors. | 2. Title contains "The PetShop". Logo, search, delivery location and cart are visible.<br>3. At least 5 collection links and 3 section headings.<br>4. Cats link present. On desktop, also Terms of use and Privacy Policy (missing on mobile: BUG-06).<br>5. **No console error or uncaught exception** outside the allowlist. |
| **TC-S02** Browse Cat > Dry Food | None. | 1. Open the Cat Food category.<br>2. Click the "Dry Food" sub-category.<br>3. Read every product card. | `catalog.json` > `category` | 1. Heading is "Cat Food".<br>2. The dry-food listing opens, headed "Cat Dry Food".<br>3. At least 1 product. **Every card has a name, a product link and an AED price above zero.** |
| **TC-S03** Product details page | At least one candidate product is in stock. | 1. Open the first in-stock product.<br>2. Check the name.<br>3. Check the price.<br>4. Check quantity and Add To Cart.<br>5. Check the delivery options. | `catalog.json` > `productCandidates` (a fallback list, so one sold-out product is not a failure) | 2. The name is the page heading and is in the browser title.<br>3. Price reads "AED n.nn" and is above zero.<br>4. Quantity is 1. Add To Cart is enabled.<br>5. At least one delivery option is shown. |

## Medium

| ID | Preconditions | Steps | Test data | Expected result |
|---|---|---|---|---|
| **TC-M01** Search for a brand (one test per brand) | None. | 1. Open the homepage.<br>2. Type the brand in the header search and press Enter.<br>3. Read every product title. | `catalog.json` > `brandSearches`: Royal Canin, Whiskas | 2. The results page opens, with the brand in its heading.<br>3. At least 1 product, and **every** title contains the brand name. |
| **TC-M02** Filter a listing by brand | The category stocks the brand. | 1. Open Cat Dry Food and note the products.<br>2. Read the count next to the brand filter, e.g. "(17)".<br>3. Apply the filter.<br>4. Read the listing again. | `catalog.json` > `brandFilter`: Hill's Science Plan | 2. The count is above zero.<br>3. The URL carries the filter. On desktop its checkbox is ticked (not on mobile: BUG-04).<br>4. The listing changed. **Every product is of that brand**, and no more are shown than the count promised. |
| **TC-M03** Change quantity in the cart | Empty cart. At least one candidate product is in stock. | 1. Add an in-stock product from its page.<br>2. Open the cart.<br>3. Increase the quantity to 3.<br>4. Decrease it by 1. | `catalog.json` > `productCandidates`<br>`cart.json` > `increasedQuantity` | 1. The cart drawer lists the product.<br>2. One line, quantity 1, at the product page's price.<br>3. **Line total = subtotal = unit price × 3.**<br>4. Subtotal = unit price × 2, and the cart icon shows 2. |

## Complex

| ID | Preconditions | Steps | Test data | Expected result |
|---|---|---|---|---|
| **TC-C01** Guest checkout up to the payment step | Empty cart, not signed in. Order submission is blocked at network level. | 1. Search from the homepage and add the first product that can be bought.<br>2. In the cart, set the quantity to 2.<br>3. Continue to checkout as a guest.<br>4. Compare the checkout summary with the cart.<br>5. Enter a guest name, email and UAE address.<br>6. Check the totals.<br>7. Check the payment step, and **stop**. | `checkout.json`: search term, quantity, dummy address, VAT rate<br>`GUEST_CHECKOUT_EMAIL` (`@example.com`) | 2. Subtotal = unit price × 2.<br>3. Shopify checkout opens.<br>4. Same product, quantity and amount.<br>5. At least 1 shipping method, each with a price or "Free".<br>6. **Total = Subtotal + Shipping.** Included VAT = Total × 5/105 (±1 fil). The Pay now button shows the Total.<br>7. Payment methods are listed and Pay now is enabled. **It is never clicked.** |
| **TC-C02** Switch delivery location: 60-minute vs standard | No delivery location set. At least one candidate product is in stock. | 1. Open an in-stock product without a location.<br>For each location, in the same session:<br>2. Choose it in "Deliver to" and reload.<br>3. Check standard delivery.<br>4. Check 60-minute delivery. | `delivery.json`: Dubai Marina (60-minute expected), Fujairah (not expected), assumed service hours 08:00–22:00 UAE | 1. Standard is offered. 60-minute asks for a location.<br>2. The header shows the area after the reload.<br>3. Standard is offered and no longer asks for a location.<br>4. **Dubai Marina: 60-minute offered. Fujairah: not offered.** Outside service hours, what Dubai shows is recorded in the report, not asserted. |
| **TC-C03** Wishlist to cart, and it is still there later | Empty wishlist and cart. At least one candidate product is in stock.<br>Signed-in test only: account credentials in `.env`. | 1. (Signed in only) Sign in.<br>2. Add an in-stock product to the wishlist.<br>3. Open the wishlist.<br>4. Open the product from there and add it to the cart.<br>5. Open the cart.<br>6. Come back: a new tab (guest), or sign out and in again (signed in). | `catalog.json` > `productCandidates`<br>`PETSHOP_USER_PHONE`, `PETSHOP_USER_PASSWORD` | 2. The heart changes to "Remove from Wishlist". The header count is 1.<br>3. The wishlist holds exactly that product.<br>4. It is added. (The wishlist itself offers no add button: BUG-13.)<br>5. It is in the cart at its product page price.<br>6. **It is still on the wishlist and in the cart.** |
| **TC-C04** "Buy Together" bundle: discount maths | Empty cart. A candidate product shows a bundle today; if none does, the test is skipped with a reason. | 1. Open the first candidate that shows a bundle.<br>2. Read the offer.<br>3. Click "Add all to cart" and open the cart.<br>4. Compare the lines with the offer.<br>5. Check the discount maths. | `catalog.json` > `bundleCandidates` | 2. At least 2 items. Old price − bundle price = advertised saving.<br>4. Every bundle item is in the cart exactly once.<br>5. Product Total = Σ old prices. Subtotal = Σ charged prices. **Product Total − Discount = Subtotal. Discount = advertised saving. Subtotal = advertised bundle price.** |

**TC-C03 has two tests.** The guest test always runs. The signed-in test uses the one test account the brief allows, and is skipped, with the reason in the report, when no login is set in `.env`. Both passed in the latest Chromium run.

## Stretch item: accessibility

| ID | What it checks | Pack |
|---|---|---|
| A11Y | axe scan of the homepage, WCAG 2.1 A/AA (`tests/04-stretch/`). Fails only on critical rules that are not already in `a11y-baseline.json`. Full results are attached to the report. | Regression |
