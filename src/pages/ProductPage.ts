import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { CartDrawer } from '../components/CartDrawer';
import { PRODUCT_TITLE_LINK } from '../components/ProductListing';
import { parseAed, parseAedAfter, parseAllAed } from '../utils/money';

/** A "Buy Together" offer, as advertised on the product page. */
export interface BundleOffer {
  productNames: string[];
  advertisedSavingFils: number;
  bundlePriceFils: number;
  /** Struck-through price of the same items bought separately. */
  bundleCompareAtFils: number;
}

/** Product details page (PDP): /products/<handle> */
export class ProductPage extends BasePage {
  /** What a delivery option says while no delivery location is set. */
  static readonly LOCATION_PROMPT = /Select your Location/i;

  /** Bundle button: "Add All 3 To Cart" on desktop, "Add all to cart" on mobile. */
  private static readonly ADD_ALL = /Add all (\d+ )?to cart/i;

  readonly cartDrawer: CartDrawer;
  readonly name: Locator;
  readonly price: Locator;
  readonly quantityInput: Locator;
  readonly addToCartButton: Locator;
  readonly standardDeliveryOption: Locator;
  readonly expressDeliveryOption: Locator;
  private readonly bundle: Locator;
  private readonly addToWishlistControl: Locator;
  private readonly removeFromWishlistControl: Locator;

  constructor(page: Page) {
    super(page);
    this.cartDrawer = new CartDrawer(page);
    this.name = this.main.getByRole('heading', { level: 1 });

    // The purchase panel. Scoping matters: recommendation carousels on the same page also have
    // buttons named "Add To Cart". `has` locators are resolved inside each candidate div, so
    // they must start from `page`, not from `main`.
    const buyBox = this.main
      .locator('div')
      .filter({ has: page.getByRole('heading', { level: 1 }) })
      .filter({ has: page.getByRole('spinbutton') })
      .last();

    // Two templates exist (BUG-08):
    //  - standard:     the price is an <h2>
    //  - subscribable: price, quantity and Add To Cart sit inside a "One time purchase" button,
    //                  next to a "Repeat & Save" option
    this.price = buyBox
      .getByRole('heading', { level: 2, name: /^AED/ })
      .or(buyBox.getByRole('button', { name: /^One time purchase/i }))
      .first();
    this.quantityInput = buyBox.getByRole('spinbutton').first();
    this.addToCartButton = buyBox.getByRole('button', { name: 'Add To Cart', exact: true }).first();
    this.standardDeliveryOption = buyBox.getByRole('button', { name: /Within \d+ Days?|Tomorrow|Today/i });
    this.expressDeliveryOption = buyBox.getByRole('button', { name: /60 Minutes/i });

    // The heart is aria-hidden (BUG-11), so role locators cannot see it. Its title is what a
    // shopper reads on hover, and it changes with the state.
    this.addToWishlistControl = this.main.getByTitle('Add to Wishlist').filter({ visible: true }).first();
    this.removeFromWishlistControl = this.main.getByTitle('Remove from Wishlist').filter({ visible: true }).first();

    // Smallest container that holds both the "Buy Together" title and its add-all button,
    // without the product's own panel (h1).
    this.bundle = this.main
      .locator('*')
      .filter({ has: page.getByRole('heading', { name: /Buy Together/i }) })
      .filter({ has: page.getByRole('button', { name: ProductPage.ADD_ALL }) })
      .filter({ hasNot: page.getByRole('heading', { level: 1 }) })
      .last();
  }

  /** Open a product by path and wait for its name. */
  async goto(path: string): Promise<void> {
    await this.open(path);
    await expect(this.name).toBeVisible();
  }

  /** True when the product can be bought now (Add To Cart is shown and enabled). */
  async isPurchasable(): Promise<boolean> {
    const shown = await this.addToCartButton.waitFor({ state: 'visible', timeout: 10_000 }).then(
      () => true,
      () => false,
    );
    return shown && (await this.addToCartButton.isEnabled());
  }

  /**
   * Open the first candidate that can be bought, instead of failing on one sold-out item.
   *
   * @returns the path that was opened; throws if every candidate is sold out
   */
  async gotoFirstAvailable(paths: readonly string[]): Promise<string> {
    for (const path of paths) {
      await this.goto(path);
      if (await this.isPurchasable()) return path;
    }
    throw new Error(`None of the candidate products is purchasable right now: ${paths.join(', ')}`);
  }

  /** The product name as displayed. */
  async productName(): Promise<string> {
    return (await this.name.innerText()).trim();
  }

  /** Current selling price in fils. (A second amount, if any, is the struck-through price.) */
  async currentPriceFils(): Promise<number> {
    return parseAed(await this.price.innerText());
  }

  /** Add the product to the cart, and wait until it is saved and the drawer is open. */
  async addToCart(): Promise<void> {
    await expect(this.addToCartButton).toBeEnabled();
    await this.withCartMutation(() => this.addToCartButton.click());
    await this.cartDrawer.expectOpen();
  }

  /** Save the product to the wishlist and wait until the heart shows it as saved. */
  async addToWishlist(): Promise<void> {
    await this.addToWishlistControl.click();
    await expect(this.removeFromWishlistControl).toBeVisible();
  }

  /**
   * Open the first candidate that currently shows a "Buy Together" bundle. Bundles come from a
   * recommendation service after page load, so each page gets time to show one.
   *
   * @returns the path that was opened, or null if no candidate has a bundle today
   */
  async gotoFirstWithBundle(paths: readonly string[]): Promise<string | null> {
    for (const path of paths) {
      await this.goto(path);
      const hasBundle = await this.bundle.waitFor({ state: 'visible', timeout: 15_000 }).then(
        () => true,
        () => false,
      );
      if (hasBundle) return path;
    }
    return null;
  }

  /** Read the "Buy Together - Save AED X" offer exactly as the shopper sees it. */
  async readBundleOffer(): Promise<BundleOffer> {
    // BUG-10: the widget first paints an empty shell ("AED 0.00"). Wait for the filled-in state.
    const titleLinks = this.bundle.locator(PRODUCT_TITLE_LINK);
    await expect(this.bundle).toContainText(/Save\s+AED\s*[\d,]+/i);
    await expect(titleLinks.nth(1)).toBeVisible();

    const text = await this.bundle.innerText();
    // The bundle's own prices (sale, then compare-at) are the last two before the add-all button.
    const [bundlePriceFils, bundleCompareAtFils] = parseAllAed(text.split(ProductPage.ADD_ALL)[0]).slice(-2);
    const productNames = (await titleLinks.allInnerTexts()).map((name) => name.trim()).filter(Boolean);
    return {
      productNames,
      advertisedSavingFils: parseAedAfter(text, 'Save'),
      bundlePriceFils,
      bundleCompareAtFils,
    };
  }

  /** Add every item of the bundle to the cart, and wait until they are saved. */
  async addBundleToCart(): Promise<void> {
    await this.withCartMutation(() => this.bundle.getByRole('button', { name: ProductPage.ADD_ALL }).click());
    await this.cartDrawer.expectOpen();
  }
}
