import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { fillSecret } from '../utils/secret-input';

/**
 * Customer account: /account. The store redirects a guest from there to /account/login.
 *
 * This full-page form is used instead of the header's sign-in dialog because it is the same
 * on desktop and mobile (mobile hides the dialog's button inside the hamburger menu).
 */
export class AccountPage extends BasePage {
  private readonly signInHeading: Locator;
  private readonly countrySelector: Locator;
  private readonly phoneInput: Locator;
  private readonly passwordInput: Locator;
  private readonly signInButton: Locator;
  private readonly signOutButton: Locator;

  constructor(page: Page) {
    super(page);
    this.signInHeading = this.main.getByRole('heading', { name: /Sign in to The Petshop account/i });
    this.countrySelector = this.main.getByRole('combobox', { name: 'Country selector' });
    // The "Mobile Number" text is not linked to its field, so the field has no accessible name.
    this.phoneInput = this.main.locator('input[type="tel"]');
    this.passwordInput = this.main.getByRole('textbox', { name: 'Password' });
    this.signInButton = this.main.getByRole('button', { name: 'Sign In', exact: true });
    this.signOutButton = this.main.getByRole('button', { name: 'Sign Out' });
  }

  /**
   * Sign in with mobile number and password, and wait until the account page confirms it.
   * Neither value reaches the report, even when sign-in fails.
   *
   * @param phone country code, a space, then the number: "+971 501234567"
   */
  async signIn(phone: string, password: string): Promise<void> {
    await this.open('/account');
    await expect(this.signInHeading).toBeVisible();
    // The field drops a number whose country is not the selected one, so select it first.
    const [countryCode] = phone.split(' ');
    await this.countrySelector.click();
    await this.page.getByRole('option').filter({ hasText: new RegExp(`\\${countryCode}\\s*$`) }).first().click();
    await fillSecret(this.phoneInput, phone);
    await fillSecret(this.passwordInput, password);
    try {
      await this.signInButton.click();
      await expect(this.signOutButton).toBeVisible();
    } catch (error) {
      // The report of a failed test includes the text of the page, form fields too.
      await this.page.goto('about:blank');
      throw error;
    }
  }

  /** Sign out, then prove it: the account page must ask for sign-in again. */
  async signOut(): Promise<void> {
    await this.open('/account');
    await this.signOutButton.click();
    // The store signs out through several redirects that end on the homepage. Opening a page
    // before they finish would cancel them.
    await this.page.waitForURL('/', { waitUntil: 'load' });
    await this.open('/account');
    await expect(this.signInHeading).toBeVisible();
  }
}
