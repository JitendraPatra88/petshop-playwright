# Approach note: The PetShop automation suite

**How I chose the 10 journeys.** I ranked flows by *shopper risk × business impact*. The highest risk is anything that silently costs money or trust: wrong totals, a broken checkout, a wrong delivery promise. Next come the paths that lead to a product (search, browse, filter). Then come the basics that tell us the site is up at all. The result:
- **Simple (S01–S03): is the shop open?** Homepage health including console errors, category browse with priced cards, and the PDP buy panel. Cheap, fast and in the smoke pack.
- **Medium (M01–M03): can I find the product, and does the cart count right?** Brand search relevance (data-driven), brand facet correctness, and quantity → subtotal maths.
- **Complex (C01–C04): can I actually buy?** Guest checkout to the payment step with totals and VAT reconciliation; a delivery-location switch (60-minute vs standard, time-aware); bundle discount maths from the advertised offer to the cart; and multi-item cart state (spend-tier nudge, removal, reload, new tab).

The smoke pack (S01–S03, M01, M03, C01) is the minimum that proves "a customer can find, add and reach payment". All 10 cases are in regression.

**What I left out, and why.**
- *Sign-in / wishlist persistence.* Sign-up needs a real UAE mobile number, and guests have no add-to-wishlist control. Faking a phone number could text a stranger, so **no account was created**. The framework is ready for it (credentials in `.env`).
- *Payment, order placement and OTP flows.* Forbidden by the brief. The checkout page object has no method that submits, and as a second line of defence a network guard aborts requests matching Shopify's order-completion operations. Nothing ever clicks Pay now, so the guard has deliberately never been exercised against a real submission.
- *Price sort as a journey.* It is genuinely broken (BUG-01), so it runs as a defect detector rather than as a red journey.
- *Visual snapshots.* Seasonal banners would make them a maintenance cost with no signal. Accessibility (axe ratchet) gave more value for the time.

**How the suite copes with a live store.** Expected values are read from the page, never stored: prices, stock, slots, spend-tier thresholds. Stock-aware fallbacks pick the first purchasable product. Delivery assertions depend on UAE store time. Money maths is done in integer fils. Waits are web-first. Hydrogen updates the cart optimistically, so cart actions also wait for the real `POST /cart.data` response; this fixed a "cart empty after navigation" race. A locator handler dismisses the first-visit tooltip, and marketing pop-up SDKs are stubbed. Each of these came from a failure seen during development, not from guesswork.

**Risks found on the site.** 10 issues are logged in `docs/BUGS.md`. The most important: price sort is wrong (BUG-01); Nosto calls a legacy endpoint that returns 500 (BUG-03); an intermittent React hydration error (BUG-07); and accessibility gaps, including controls nested inside a button and critical `button-name` failures. Testability risk: there are no `data-testid`s, and desktop and mobile render different DOMs (two banners, different button names, a drawer without a title).

**Growing this into a full regression suite.**
1. *Coverage.* Add the signed-in journeys behind one seeded account per environment (wishlist, addresses, Repeat & Save subscriptions, order history). Add coupon rules (PET20 first-order code, spend tiers 5/8/10%). Add the Dog/Fish/Bird category trees as data-driven rows, not new specs.
2. *Environments.* Run against staging with seeded catalogue data and mocked delivery zones (`page.route` on the delivery API) for deterministic 60-minute coverage. Keep a small read-only smoke pack for production.
3. *Pipeline.* Smoke on every PR (about 2 minutes). Regression nightly across Chromium, mobile and Firefox, sharded. Publish the JUnit and HTML reports.
4. *Flake policy.* Retries are allowed only in CI, and the report flags any retried test as **flaky**. A flaky test gets a ticket and an owner within a day, and is quarantined with a `@quarantine` tag and an expiry date, never left to retry silently. Track the flake rate per test over time.
5. *Team.* Agree a locator contract with the developers (`data-testid` on cards, prices and cart lines). Review page objects like production code. Keep a "known issues" allowlist (console, accessibility) that each new item must justify with a bug ID.
