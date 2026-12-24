# Approach note

**How I chose the journeys.** I ranked flows by shopper risk × business impact. First, anything that silently costs money or trust: wrong totals, a broken checkout, a false delivery promise. Then the ways to reach a product. Then proof that the site is up.

- **Simple: is the shop open?** Homepage health, category browsing, product page.
- **Medium: can I find it, and does the cart count right?** Brand search, brand filter, quantity maths.
- **Complex: can I actually buy?** Guest checkout to payment, 60-minute vs standard delivery by location, wishlist to cart, bundle discount maths.

Smoke is the shortest proof that a customer can find, add and reach payment: S01–S03, M01, M03, C01.

**What I left out, and why.**

- *Payment and order placement:* forbidden by the brief. The checkout page object cannot click Pay now, and a network guard blocks order submission.
- *Price sort as a journey:* it is broken on the site (BUG-01), so the test would always fail. It is logged as a bug instead.
- *Visual snapshots:* seasonal banners would break them weekly. An accessibility scan gave more value.

**Coping with a live store.** Prices and stock are read from the page, never stored. Sold-out products are skipped. Delivery checks follow UAE time. Money is calculated in whole fils. The hardest problem was the cart: it paints changes before they are saved, then briefly shows the old quantity. Cart steps therefore wait for the shopper's own request, and then for the page to refresh its data.

**Main risks found** (13 defects in [BUGS.md](BUGS.md)):

- Price sort is wrong (BUG-01).
- The wishlist marks products "Out of Stock" that can be bought (BUG-13).
- A quick second click on quantity can order the wrong number (BUG-12).
- The site has no test IDs, and its desktop and mobile pages differ, so UI tests cost more to maintain.

**Growing this into full regression.**

1. *Coverage:* signed-in journeys (addresses, orders, Repeat & Save), coupons, and other pet types as extra data rows rather than new specs.
2. *Environments:* most tests on staging with seeded data and mocked delivery zones, and a small read-only smoke pack on production.
3. *Pipeline:* smoke on every pull request, sharded daily regression on three browsers, one report for stakeholders.
4. *Flaky tests:* a retried pass counts as a defect in the suite. It gets an owner within a day, and quarantine with an expiry date if the fix takes longer.
5. *Team:* agree `data-testid`s with developers, review page objects like production code, and require a bug ID for every allowlisted issue.
