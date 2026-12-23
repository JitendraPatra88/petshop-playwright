import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { parseAed } from '../utils/money';

export interface GuestAddress {
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  emirate: string;
}

export interface CheckoutLine {
  quantity: number;
  description: string;
  priceFils: number;
}

/**
 * Shopify one-page checkout (storefront.thepetshop.com/checkouts/...).
 *
 * SAFETY: this object intentionally has NO method that submits the order.
 * `payNowButton` is exposed only so tests can assert the payment step is
 * reached and shows the right amount. A network guard in the fixtures also
 * aborts any order-completion request as a second line of defence.
 */
export class CheckoutPage extends BasePage {
  readonly contact: Locator;
  readonly emailInput: Locator;
  readonly delivery: Locator;
  readonly shippingMethods: Locator;
  readonly payment: Locator;
  readonly payNowButton: Locator;
  readonly orderSummaryToggle: Locator;
  readonly cartTable: Locator;
  readonly costSummary: Locator;

  constructor(page: Page) {
    super(page);
    this.contact = this.main.getByRole('region', { name: 'Contact' });
    this.emailInput = this.main.getByRole('textbox', { name: 'Email' });
    this.delivery = this.main.getByRole('group', { name: 'Delivery' });
    this.shippingMethods = this.main.getByRole('group', { name: 'Choose a shipping method' });
    this.payment = this.main.getByRole('region', { name: 'Payment' });
    this.payNowButton = this.main.getByRole('button', { name: /^Pay now/i });
    // Mobile collapses the summary behind a toggle at the top ("Order summary Total price AED x").
    this.orderSummaryToggle = page
      .getByRole('complementary')
      .getByRole('button', { name: /^(Show )?Order summary/i })
      .filter({ visible: true });
    this.cartTable = page.getByRole('table', { name: 'Shopping cart' }).filter({ visible: true }).first();
    this.costSummary = page.getByRole('table', { name: 'Cost summary' }).filter({ visible: true }).first();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/checkouts\//, { timeout: 45_000 });
    await expect(this.page).toHaveTitle(/Checkout/i);
    await expect(this.emailInput).toBeVisible();
  }

  async revealOrderSummary(): Promise<void> {
    if ((await this.orderSummaryToggle.count()) > 0) await this.orderSummaryToggle.first().click();
    await expect(this.costSummary).toBeVisible();
  }

  async fillGuestDetails(email: string, address: GuestAddress): Promise<void> {
    await this.emailInput.fill(email);
    await this.main.getByRole('textbox', { name: /^First name/ }).fill(address.firstName);
    await this.main.getByRole('textbox', { name: 'Last name' }).fill(address.lastName);
    const addressInput = this.main.getByRole('combobox', { name: 'Address' })
      .or(this.main.getByRole('textbox', { name: 'Address', exact: true }))
      .first();
    await addressInput.fill(address.address);
    await addressInput.press('Escape'); // dismiss Google address suggestions overlay
    await this.main.getByRole('textbox', { name: 'City' }).fill(address.city);
    await this.main.getByRole('combobox', { name: 'Emirate' }).selectOption({ label: address.emirate });
  }

  async readLines(): Promise<CheckoutLine[]> {
    const rows = this.cartTable.getByRole('row').filter({ has: this.page.getByRole('cell') });
    const lines: CheckoutLine[] = [];
    for (const row of await rows.all()) {
      const cells = row.getByRole('cell');
      const quantityText = await cells.nth(0).innerText();
      lines.push({
        quantity: Number.parseInt(quantityText.match(/\d+/)?.[0] ?? 'NaN', 10),
        description: (await cells.nth(1).innerText()).trim(),
        priceFils: parseAed(await cells.last().innerText()),
      });
    }
    return lines;
  }

  /** Value of a "Cost summary" row: Subtotal, Shipping, Total. Null when the cell is empty. */
  async costRow(label: 'Subtotal' | 'Shipping' | 'Total'): Promise<number | null> {
    const row = this.costSummary.getByRole('row').filter({
      has: this.page.getByRole('rowheader', { name: label, exact: true }),
    });
    const text = await row.innerText();
    return /AED/.test(text) ? parseAed(text) : /free/i.test(text) ? 0 : null;
  }

  async includedTaxesFils(): Promise<number> {
    const row = this.costSummary.getByRole('row', { name: /Including AED .* in taxes/i });
    return parseAed(await row.innerText());
  }

  /** Each shipping option: its title (e.g. "Standard Delivery") and cost. */
  async readShippingOptions(): Promise<Array<{ title: string; costFils: number | null; text: string }>> {
    await expect(this.shippingMethods).toBeVisible({ timeout: 30_000 });
    // Each option is a nested (unnamed) group: title heading + delivery promise + price.
    const optionGroups = this.shippingMethods.getByRole('group').filter({
      has: this.page.getByRole('heading', { level: 3 }),
    });
    await expect(optionGroups.first()).toBeVisible();
    const options = [];
    for (const option of await optionGroups.all()) {
      const text = await option.innerText();
      options.push({
        title: (await option.getByRole('heading', { level: 3 }).innerText()).trim(),
        costFils: /AED/.test(text) ? parseAed(text) : /free/i.test(text) ? 0 : null,
        text: text.replace(/\s+/g, ' ').trim(),
      });
    }
    return options;
  }

  async payNowAmountFils(): Promise<number> {
    return parseAed(await this.payNowButton.innerText());
  }
}
