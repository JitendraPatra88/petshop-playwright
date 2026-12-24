import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { SignInDialog } from '../components/SignInDialog';
import { parseAedAfter, parseAllAed } from '../utils/money';

/** One product line in the cart. */
export interface CartLine {
  name: string;
  quantity: number;
  /** Amount charged for the line (quantity x unit selling price). */
  lineTotalFils: number;
  /** Struck-through amount before discount. Equals `lineTotalFils` when not on sale. */
  lineCompareAtFils: number;
}

/** Shopping cart: /cart */
export class CartPage extends BasePage {
  private readonly heading: Locator;
  private readonly lineItems: Locator;
  private readonly orderSummary: Locator;
  private readonly continueToCheckoutButton: Locator;
  private readonly signInDialog: SignInDialog;

  constructor(page: Page) {
    super(page);
    this.signInDialog = new SignInDialog(page);
    this.heading = this.main.getByRole('heading', { name: 'Shopping cart', level: 1 });
    // A cart line is the list item that offers "Remove" (recommendation tiles do not).
    this.lineItems = this.main
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: 'Remove' }) });
    this.orderSummary = this.main.getByRole('region', { name: 'Order summary' });
    // Desktop: inside the Order summary. Mobile: in a sticky bar outside it.
    this.continueToCheckoutButton = this.main
      .getByRole('button', { name: 'Continue to Checkout' })
      .filter({ visible: true })
      .first();
  }

  /** Open the cart directly. */
  async goto(): Promise<void> {
    await this.open('/cart');
    await this.expectOpen();
  }

  /** Assert the cart page is showing. */
  async expectOpen(): Promise<void> {
    await expect(this.heading).toBeVisible();
  }

  /** Assert how many different products are in the cart. */
  async expectLineCount(count: number): Promise<void> {
    await expect(this.lineItems).toHaveCount(count);
  }

  /** Assert a product is in the cart. */
  async expectContains(productName: string): Promise<void> {
    await expect(this.line(productName)).toBeVisible();
  }

  /** Assert the subtotal. Polls, because the summary is recalculated after each cart change. */
  async expectSubtotal(fils: number): Promise<void> {
    await expect.poll(() => this.summaryAmount('Subtotal'), { message: 'cart subtotal (fils)' }).toBe(fils);
  }

  /** Read every line: name, quantity and amounts. */
  async readLines(): Promise<CartLine[]> {
    const lines: CartLine[] = [];
    for (const item of await this.lineItems.all()) {
      const name = (await item.getByRole('heading', { level: 3 }).innerText()).trim();
      const text = await item.innerText();
      // Skip the "Repeat & Save" upsell amount. The charged amount follows it, then the old price.
      const amounts = parseAllAed(text.replace(/Upgrade to Repeat & Save[\s\S]*?Off\)/i, ''));
      const [lineTotalFils, lineCompareAtFils = lineTotalFils] = amounts;
      lines.push({ name, quantity: parseQuantity(text), lineTotalFils, lineCompareAtFils });
    }
    return lines;
  }

  /** Step a line's quantity up or down with the + / - buttons until it reaches `target`. */
  async setQuantity(productName: string, target: number): Promise<void> {
    const line = this.line(productName);
    let quantity = parseQuantity(await line.innerText());
    while (quantity !== target) {
      const up = quantity < target;
      const button = line.getByRole('button', { name: up ? 'Increase quantity' : 'Decrease quantity' });
      await this.withCartMutation(() => button.click());
      quantity += up ? 1 : -1;
      await expect(line).toContainText(new RegExp(`Quantity,\\s*${quantity}(?!\\d)`));
    }
  }

  /** An amount in the Order summary, in fils. */
  async summaryAmount(label: 'Product Total' | 'Product Discount' | 'Subtotal'): Promise<number> {
    return parseAedAfter(await this.orderSummary.innerText(), label);
  }

  /** Continue to checkout and choose "Continue as a Guest" in the sign-in dialog. */
  async proceedToCheckoutAsGuest(): Promise<void> {
    await this.continueToCheckoutButton.click();
    await this.signInDialog.continueAsGuest();
  }

  /** The line of one product. */
  private line(productName: string): Locator {
    return this.lineItems.filter({ has: this.page.getByRole('heading', { name: productName, exact: true }) });
  }
}

/** Quantity from a cart line's text ("Quantity, 2"). Throws (quoting the text) when absent. */
function parseQuantity(lineText: string): number {
  const match = lineText.match(/Quantity,\s*(\d+)/);
  if (!match) throw new Error(`No quantity found in cart line: "${lineText}"`);
  return Number.parseInt(match[1], 10);
}
