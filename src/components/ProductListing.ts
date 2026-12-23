import { expect, type Locator } from '@playwright/test';
import { toFils } from '../utils/money';

export interface ProductCardData {
  name: string;
  href: string;
  /** Current selling price of the card's default variant, in fils. Null if no price shown. */
  priceFils: number | null;
}

/**
 * A grid of product cards (category, search, deals pages).
 *
 * Each card renders two links to the same product: an image link
 * (accessible name "Picture of ...") and a plain-text title link.
 * The title link is the shopper-facing product name, so it is our anchor.
 * The site exposes no card role or test id; RECOMMENDATION for the dev team:
 * add data-testid="product-card" / "product-price" to make this trivial.
 */
export class ProductListing {
  readonly titleLinks: Locator;

  constructor(private readonly scope: Locator) {
    this.titleLinks = scope.locator('a[href*="/products/"]:not(:has(img))').filter({ visible: true });
  }

  async expectHasProducts(minimum = 1): Promise<void> {
    await expect(this.titleLinks.first()).toBeVisible();
    expect(await this.titleLinks.count()).toBeGreaterThanOrEqual(minimum);
  }

  async productNames(): Promise<string[]> {
    const names = await this.titleLinks.allInnerTexts();
    return names.map((n) => n.trim()).filter(Boolean);
  }

  titleLink(name: string): Locator {
    return this.titleLinks.filter({ hasText: name }).first();
  }

  async openProductAt(index: number): Promise<string> {
    const link = this.titleLinks.nth(index);
    const name = (await link.innerText()).trim();
    await link.click();
    return name;
  }

  /**
   * Read name, link and displayed price for every visible card in one round trip.
   * Card boundary = nearest ancestor of the title link that shows an AED price.
   */
  async readCards(): Promise<ProductCardData[]> {
    const raw = await this.titleLinks.evaluateAll((links) =>
      links.map((link) => {
        const href = link.getAttribute('href');
        let card: HTMLElement | null = link as HTMLElement;
        while (card && !/AED\s*[\d,]/.test(card.innerText)) {
          card = card.parentElement;
          // Never climb into a container holding a *different* product: no borrowed prices.
          const others = card?.querySelectorAll(`a[href*="/products/"]:not([href="${href}"])`).length ?? 0;
          if (others > 0) {
            card = null;
          }
        }
        const price = card?.innerText.match(/AED\s*([\d,]+(?:\.\d{1,2})?)/)?.[1] ?? null;
        return {
          name: (link as HTMLElement).innerText.trim(),
          href: href ?? '',
          price,
        };
      }),
    );
    return raw.map((c) => ({ name: c.name, href: c.href, priceFils: c.price ? toFils(c.price) : null }));
  }
}
