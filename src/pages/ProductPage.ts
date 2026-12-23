import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { CartDrawer } from '../components/CartDrawer';
import { parseAed, parseAllAed } from '../utils/money';

export interface BundleOffer {
  productNames: string[];
  advertisedSavingFils: number;
  bundlePriceFils: number;
  bundleCompareAtFils: number;
}

/** Product detail page: /products/<handle> */
export class ProductPage extends BasePage {
  /** Bundle CTA: desktop "Add All 3 To Cart", mobile "Add all to cart". */
  static readonly ADD_ALL = /Add all (\d+ )?to cart/i;

  readonly name: Locator;
  readonly quantityInput: Locator;
  /**
   * The purchase panel (name, price, delivery, size, qty, Add To Cart).
   * Scoping matters: recommendation carousels on the same page also
   * render buttons named "Add To Cart".
   */
  readonly buyBox: Locator;
  readonly price: Locator;
  readonly addToCartButton: Locator;
  readonly standardDeliveryOption: Locator;
  readonly expressDeliveryOption: Locator;
  readonly cartDrawer: CartDrawer;
  readonly bundle: Locator;

  constructor(page: Page) {
    super(page);
    this.name = this.main.getByRole('heading', { level: 1 });
    // Note: `has` locators are resolved relative to each candidate div, so they
    // must be page-rooted (not chained from `main`).
    this.buyBox = this.main
      .locator('div')
      .filter({ has: page.getByRole('heading', { level: 1 }) })
      .filter({ has: page.getByRole('spinbutton') })
      .last();
    // Two PDP templates exist:
    //  - standard:      price in an <h2>, spinbutton labelled "Qty"
    //  - subscribable:  price, an UNLABELLED spinbutton and Add To Cart all nested inside a
    //                   "One time purchase ..." button (next to a "Repeat & Save" option)
    this.quantityInput = this.buyBox.getByRole('spinbutton').first();
    this.price = this.buyBox
      .getByRole('heading', { level: 2, name: /^AED/ })
      .or(this.buyBox.getByRole('button', { name: /^One time purchase/i }))
      .first();
    this.addToCartButton = this.buyBox.getByRole('button', { name: 'Add To Cart', exact: true }).first();
    this.standardDeliveryOption = this.buyBox.getByRole('button', { name: /Within \d+ Days?|Tomorrow|Today/i });
    this.expressDeliveryOption = this.buyBox.getByRole('button', { name: /60 Minutes/i });
    this.cartDrawer = new CartDrawer(page);
    // Smallest container (any element type: the widget uses <section>s) holding the
    // "Buy Together" title and its add-all button, excluding the product's own panel (h1).
    this.bundle = this.main
      .locator('*')
      .filter({ has: page.getByRole('heading', { name: /Buy Together/i }) })
      .filter({ has: page.getByRole('button', { name: ProductPage.ADD_ALL }) })
      .filter({ hasNot: page.getByRole('heading', { level: 1 }) })
      .last();
  }

  async goto(path: string): Promise<void> {
    await this.open(path);
    await expect(this.name).toBeVisible();
  }

  /**
   * Stock changes through the day. Open the first candidate whose Add To Cart
   * is enabled instead of failing on one sold-out SKU. Returns the path used.
   */
  async gotoFirstAvailable(paths: readonly string[]): Promise<string> {
    for (const path of paths) {
      await this.goto(path);
      if ((await this.addToCartButton.count()) > 0 && (await this.addToCartButton.isEnabled())) return path;
    }
    throw new Error(`None of the candidate products is purchasable right now: ${paths.join(', ')}`);
  }

  async productName(): Promise<string> {
    return (await this.name.innerText()).trim();
  }

  /** Current selling price in fils (first AED amount; the second, if any, is the struck-through price). */
  async currentPriceFils(): Promise<number> {
    return parseAed(await this.price.innerText());
  }

  async addToCart(): Promise<void> {
    await expect(this.addToCartButton).toBeEnabled();
    await this.withCartMutation(() => this.addToCartButton.click());
    await this.cartDrawer.expectOpen();
  }

  async hasBundle(): Promise<boolean> {
    return (await this.bundle.count()) > 0 && (await this.bundle.isVisible());
  }

  /** Read the "Buy Together - Save AED X" offer as displayed to the shopper. */
  async readBundleOffer(): Promise<BundleOffer> {
    await expect(this.bundle).toBeVisible();
    // The widget first paints an empty shell ("Combo 1..3", "AED 0.00") and fills in
    // products and the saving afterwards: wait for the populated state.
    await expect(this.bundle).toContainText(/Save\s+AED\s*[\d,]+/i);
    await expect(this.bundle.locator('a[href*="/products/"]:not(:has(img))').nth(1)).toBeVisible();
    const text = await this.bundle.innerText();
    const saving = text.match(/Save\s+AED\s*([\d,]+(?:\.\d{1,2})?)/i);
    if (!saving) throw new Error(`Bundle saving not found in: ${text}`);
    // The bundle's own total pair (sale, compare-at) sits immediately before "Add All N To Cart".
    const beforeButton = text.split(ProductPage.ADD_ALL)[0];
    const amounts = parseAllAed(beforeButton);
    const [bundlePriceFils, bundleCompareAtFils] = amounts.slice(-2);
    const productNames = (
      await this.bundle.locator('a[href*="/products/"]:not(:has(img))').allInnerTexts()
    ).map((n) => n.trim()).filter(Boolean);
    return {
      productNames,
      advertisedSavingFils: parseAed(`AED ${saving[1]}`),
      bundlePriceFils,
      bundleCompareAtFils,
    };
  }

  async addBundleToCart(): Promise<void> {
    await this.withCartMutation(() => this.bundle.getByRole('button', { name: ProductPage.ADD_ALL }).click());
    await this.cartDrawer.expectOpen();
  }
}
