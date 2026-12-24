import { expect, type Locator } from '@playwright/test';
import { toFils } from '../utils/money';

/**
 * A product's title link. Each card renders two links to the same product: an image link
 * and a plain-text title link. The title is what the shopper reads, so it is our anchor.
 *
 * The site gives cards no role or test id, so the product URL is the stable contract here.
 * Recommendation to the dev team (docs/BUGS.md): add data-testid="product-card".
 */
export const PRODUCT_TITLE_LINK = 'a[href*="/products/"]:not(:has(img))';

/** What a shopper sees on one product card. */
export interface ProductCardData {
  name: string;
  href: string;
  /** Current selling price in fils, or null if the card shows no price. */
  priceFils: number | null;
}

/** A grid of product cards, used by the category, search and wishlist pages. */
export class ProductListing {
  private readonly titleLinks: Locator;

  /** @param scope the part of the page that holds the grid, normally <main> */
  constructor(scope: Locator) {
    this.titleLinks = scope.locator(PRODUCT_TITLE_LINK).filter({ visible: true });
  }

  /** Wait until the grid shows at least `minimum` products. */
  async expectHasProducts(minimum = 1): Promise<void> {
    await expect(this.titleLinks.nth(minimum - 1)).toBeVisible();
  }

  /** Product names in the order they are listed. Icon-only links (wishlist cards) have no name and are dropped. */
  async productNames(): Promise<string[]> {
    const names = await this.titleLinks.allInnerTexts();
    return names.map((name) => name.trim()).filter(Boolean);
  }

  /** The title link of one product, by name. */
  titleLink(name: string): Locator {
    return this.titleLinks.filter({ hasText: name }).first();
  }

  /**
   * Wait until the grid stops showing `previousNames`. The URL changes before the grid
   * re-renders, so reading straight after a filter or sort could return the old list and
   * make a check pass or fail for the wrong reason.
   */
  async expectChangedFrom(previousNames: string[]): Promise<void> {
    await expect
      .poll(() => this.productNames(), { message: 'product listing should re-render' })
      .not.toEqual(previousNames);
  }

  /**
   * Read name, link and price of every visible card in one round trip to the browser.
   * A card's boundary is the nearest ancestor of its title link that shows an AED price.
   */
  async readCards(): Promise<ProductCardData[]> {
    const cards = await this.titleLinks.evaluateAll((links) =>
      links.map((link) => {
        const href = link.getAttribute('href') ?? '';
        let card: HTMLElement | null = link as HTMLElement;
        while (card && !/AED\s*[\d,]/.test(card.innerText)) {
          card = card.parentElement;
          // Never climb into a container that holds a different product: no borrowed prices.
          if (card?.querySelector(`a[href*="/products/"]:not([href="${href}"])`)) card = null;
        }
        const price = card?.innerText.match(/AED\s*([\d,]+(?:\.\d{1,2})?)/)?.[1] ?? null;
        return { name: (link as HTMLElement).innerText.trim(), href, price };
      }),
    );
    return cards.map(({ name, href, price }) => ({ name, href, priceFils: price ? toFils(price) : null }));
  }
}
