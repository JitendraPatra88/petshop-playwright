import { expect, type Locator, type Page } from '@playwright/test';

/** Sign-in dialog shown when a guest clicks "Continue to Checkout". */
export class SignInDialog {
  private readonly title: Locator;
  private readonly continueAsGuestButton: Locator;

  constructor(page: Page) {
    const heading = page.getByRole('heading', { name: /Sign in to The Petshop account/i });
    const dialog = page.getByRole('dialog').filter({ has: heading });
    this.title = dialog.getByRole('heading', { name: /Sign in to The Petshop account/i });
    this.continueAsGuestButton = dialog.getByRole('button', { name: 'Continue as a Guest' });
  }

  /** Decline to sign in and carry on to checkout as a guest. */
  async continueAsGuest(): Promise<void> {
    await expect(this.title).toBeVisible();
    await this.continueAsGuestButton.click();
  }
}
