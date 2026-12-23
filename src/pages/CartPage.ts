import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { SignInDialog } from '../components/SignInDialog';
import { parseAed, parseAllAed } from '../utils/money';

export interface CartLine {
  name: string;
  quantity: number;
  /** Line total actually charged (quantity x unit selling price). */
  lineTotalFils: number;
  /** Struck-through line total before discount; equals lineTotal when not on sale. */
  lineCompareAtFils: number;
}

export interface SpendTierNudge {
  remainingFils: number;
  thresholdsFils: number[];
}

/** /cart */
export class CartPage extends BasePage {
  readonly heading: Locator;
  readonly lineItems: Locator;
  readonly orderSummary: Locator;
  readonly continueToCheckoutButton: Locator;
  readonly spendTierNudge: Locator;
  readonly signIn: SignInDialog;

  constructor(page: Page) {
    super(page);
    this.heading = this.main.getByRole('heading', { name: 'Shopping cart', level: 1 });
    // A cart line is the list item that offers "Remove" (recommendation tiles do not).
    this.lineItems = this.main
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: 'Remove' }) });
    this.orderSummary = this.main.getByRole('region', { name: 'Order summary' });
    // Desktop: inside the Order summary region. Mobile: in a sticky bottom bar outside it.
    this.continueToCheckoutButton = this.main
      .getByRole('button', { name: 'Continue to Checkout' })
      .filter({ visible: true })
      .first();
    // textContent joins the nudge's spans without spaces ("AddAED 348more"), so allow \s*.
    this.spendTierNudge = this.main
      .locator('div')
      .filter({ hasText: /Add\s*AED\s*[\d,.]+\s*more\s*for/i })
      .filter({ hasText: /Spend\s*AED/i })
      .last();
    this.signIn = new SignInDialog(page);
  }

  async goto(): Promise<void> {
    await this.open('/cart');
    await expect(this.heading).toBeVisible();
  }

  line(productName: string): Locator {
    return this.lineItems.filter({ has: this.page.getByRole('heading', { name: productName, exact: true }) });
  }

  async expectLineCount(count: number): Promise<void> {
    await expect(this.lineItems).toHaveCount(count);
  }

  async readLines(): Promise<CartLine[]> {
    const lines: CartLine[] = [];
    for (const item of await this.lineItems.all()) {
      const name = (await item.getByRole('heading', { level: 3 }).innerText()).trim();
      const text = await item.innerText();
      const quantity = Number.parseInt(text.match(/Quantity,\s*(\d+)/)?.[1] ?? 'NaN', 10);
      // Ignore the "Repeat & Save" upsell amount; the charged amounts follow it.
      const amounts = parseAllAed(text.replace(/Upgrade to Repeat & Save[\s\S]*?Off\)/i, ''));
      const [lineTotalFils, maybeCompare] = amounts;
      lines.push({ name, quantity, lineTotalFils, lineCompareAtFils: maybeCompare ?? lineTotalFils });
    }
    return lines;
  }

  async increaseQuantity(productName: string): Promise<void> {
    const line = this.line(productName);
    const before = await this.quantityOf(productName);
    await this.withCartMutation(() => line.getByRole('button', { name: 'Increase quantity' }).click());
    await expect(line).toContainText(`Quantity, ${before + 1}`);
  }

  async decreaseQuantity(productName: string): Promise<void> {
    const line = this.line(productName);
    const before = await this.quantityOf(productName);
    await this.withCartMutation(() => line.getByRole('button', { name: 'Decrease quantity' }).click());
    await expect(line).toContainText(`Quantity, ${before - 1}`);
  }

  async setQuantity(productName: string, target: number): Promise<void> {
    let current = await this.quantityOf(productName);
    while (current < target) {
      await this.increaseQuantity(productName);
      current += 1;
    }
    while (current > target) {
      await this.decreaseQuantity(productName);
      current -= 1;
    }
  }

  async quantityOf(productName: string): Promise<number> {
    const text = await this.line(productName).innerText();
    return Number.parseInt(text.match(/Quantity,\s*(\d+)/)?.[1] ?? 'NaN', 10);
  }

  async remove(productName: string): Promise<void> {
    await this.withCartMutation(() => this.line(productName).getByRole('button', { name: 'Remove' }).click());
    await expect(this.line(productName)).toHaveCount(0);
  }

  /** Amount next to a label in the Order summary, e.g. "Subtotal", "Product Discount". */
  async summaryAmount(label: string): Promise<number> {
    const text = await this.orderSummary.innerText();
    const match = text.match(new RegExp(`${label}\\s*-?\\s*AED\\s*([\\d,]+(?:\\.\\d{1,2})?)`, 'i'));
    if (!match) throw new Error(`"${label}" not found in order summary: ${text}`);
    return parseAed(`AED ${match[1]}`);
  }

  async hasSummaryRow(label: string): Promise<boolean> {
    return new RegExp(label, 'i').test(await this.orderSummary.innerText());
  }

  /** Waits for the summary subtotal to show an exact amount (cart recalculation is async). */
  async expectSubtotal(fils: number): Promise<void> {
    await expect
      .poll(async () => this.summaryAmount('Subtotal'), { message: 'cart subtotal', timeout: 15_000 })
      .toBe(fils);
  }

  async readSpendTierNudge(): Promise<SpendTierNudge | null> {
    if ((await this.spendTierNudge.count()) === 0) return null;
    const text = await this.spendTierNudge.innerText();
    const remaining = text.match(/Add\s+AED\s*([\d,]+(?:\.\d{1,2})?)\s+more/i);
    if (!remaining) return null;
    const remainingFils = parseAed(`AED ${remaining[1]}`);
    const thresholdsFils = parseAllAed(text.replace(remaining[0], ''));
    return { remainingFils, thresholdsFils };
  }

  async proceedToCheckoutAsGuest(): Promise<void> {
    await this.continueToCheckoutButton.click();
    await this.signIn.continueAsGuest();
  }
}
