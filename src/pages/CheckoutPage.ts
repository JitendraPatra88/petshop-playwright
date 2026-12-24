import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { parseAed, parseCost } from '../utils/money';

/** Guest delivery details, from test-data/checkout.json. */
export interface GuestAddress {
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  emirate: string;
}

/** One product row in the checkout order summary. */
export interface CheckoutLine {
  quantity: number;
  description: string;
  priceFils: number;
}

/** One shipping method offered at checkout. */
export interface ShippingOption {
  /** Everything the shopper reads: name, delivery promise and price. */
  text: string;
  /** 0 when free, null when no price is shown. */
  costFils: number | null;
}

/**
 * Shopify one-page checkout: storefront.thepetshop.com/checkouts/...
 *
 * SAFETY: this class deliberately has NO method that submits the order, and keeps the
 * "Pay now" button private. Tests can only assert that the payment step is reached. The
 * `orderSafetyNet` fixture blocks order submission at network level as a second defence.
 */
export class CheckoutPage extends BasePage {
  private readonly emailInput: Locator;
  private readonly shippingMethods: Locator;
  private readonly payment: Locator;
  private readonly payNowButton: Locator;
  private readonly orderSummaryToggle: Locator;
  private readonly cartTable: Locator;
  private readonly costSummary: Locator;

  constructor(page: Page) {
    super(page);
    this.emailInput = this.main.getByRole('textbox', { name: 'Email' });
    this.shippingMethods = this.main.getByRole('group', { name: 'Choose a shipping method' });
    this.payment = this.main.getByRole('region', { name: 'Payment' });
    this.payNowButton = this.main.getByRole('button', { name: /^Pay now/i });
    // Mobile only: the summary is collapsed behind "Order summary Total price AED x".
    this.orderSummaryToggle = page
      .getByRole('complementary')
      .getByRole('button', { name: /^(Show )?Order summary/i })
      .filter({ visible: true });
    this.cartTable = page.getByRole('table', { name: 'Shopping cart' }).filter({ visible: true }).first();
    this.costSummary = page.getByRole('table', { name: 'Cost summary' }).filter({ visible: true }).first();
  }

  /** Assert checkout has opened. Allows extra time: it is a redirect to another host. */
  async expectOpen(): Promise<void> {
    await expect(this.page).toHaveURL(/\/checkouts\//, { timeout: 45_000 });
    await expect(this.page).toHaveTitle(/Checkout/i);
    await expect(this.emailInput).toBeVisible();
  }

  /** Make the order summary readable: expands it on mobile, does nothing on desktop. */
  async revealOrderSummary(): Promise<void> {
    if ((await this.orderSummaryToggle.count()) > 0) await this.orderSummaryToggle.first().click();
    await expect(this.costSummary).toBeVisible();
  }

  /** Fill the contact email and the delivery address, which makes shipping methods appear. */
  async fillGuestDetails(email: string, address: GuestAddress): Promise<void> {
    await this.emailInput.fill(email);
    await this.main.getByRole('textbox', { name: /^First name/ }).fill(address.firstName);
    await this.main.getByRole('textbox', { name: 'Last name' }).fill(address.lastName);
    // The address field is a combobox once Google suggestions have loaded, a textbox before that.
    const addressInput = this.main
      .getByRole('combobox', { name: 'Address' })
      .or(this.main.getByRole('textbox', { name: 'Address', exact: true }))
      .first();
    await addressInput.fill(address.address);
    await addressInput.press('Escape'); // close the suggestions, which cover the next fields
    await this.main.getByRole('textbox', { name: 'City' }).fill(address.city);
    await this.main.getByRole('combobox', { name: 'Emirate' }).selectOption({ label: address.emirate });
  }

  /** Read the products listed in the order summary. */
  async readLines(): Promise<CheckoutLine[]> {
    const rows = this.cartTable.getByRole('row').filter({ has: this.page.getByRole('cell') });
    const lines: CheckoutLine[] = [];
    for (const row of await rows.all()) {
      const cells = row.getByRole('cell');
      const quantityText = await cells.first().innerText();
      lines.push({
        quantity: Number.parseInt(quantityText.match(/\d+/)?.[0] ?? 'NaN', 10),
        description: (await cells.nth(1).innerText()).trim(),
        priceFils: parseAed(await cells.last().innerText()),
      });
    }
    return lines;
  }

  /** A row of the cost summary in fils: 0 for "Free", null while the row has no value yet. */
  async costRow(label: 'Subtotal' | 'Shipping' | 'Total'): Promise<number | null> {
    const row = this.costSummary.getByRole('row').filter({
      has: this.page.getByRole('rowheader', { name: label, exact: true }),
    });
    return parseCost(await row.innerText());
  }

  /** The VAT amount from "Including AED x in taxes", in fils. */
  async includedTaxesFils(): Promise<number> {
    const row = this.costSummary.getByRole('row', { name: /Including AED .* in taxes/i });
    return parseAed(await row.innerText());
  }

  /** Wait for the shipping methods and read them all. */
  async readShippingOptions(): Promise<ShippingOption[]> {
    // Shopify calculates the rates after the address is complete, so allow extra time.
    await expect(this.shippingMethods).toBeVisible({ timeout: 30_000 });
    // Each option is a nested, unnamed group: heading, delivery promise and price.
    const groups = this.shippingMethods.getByRole('group').filter({
      has: this.page.getByRole('heading', { level: 3 }),
    });
    await expect(groups.first()).toBeVisible();
    const texts = await groups.allInnerTexts();
    return texts.map((text) => ({ text: text.replace(/\s+/g, ' ').trim(), costFils: parseCost(text) }));
  }

  /** The amount printed on the "Pay now" button, in fils. */
  async payNowAmountFils(): Promise<number> {
    return parseAed(await this.payNowButton.innerText());
  }

  /** Assert the payment step is reached: methods are listed and "Pay now" is ready. Never clicks it. */
  async expectPaymentStepReached(): Promise<void> {
    await expect(this.payment).toBeVisible();
    await expect(this.payment.getByRole('radio').first()).toBeVisible();
    await expect(this.payNowButton).toBeEnabled();
  }
}
