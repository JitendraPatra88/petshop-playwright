import { expect, type Locator, type Page } from '@playwright/test';

/** Auth gate shown when a guest clicks "Continue to Checkout". */
export class SignInDialog {
  readonly dialog: Locator;
  readonly title: Locator;
  readonly continueAsGuestButton: Locator;

  constructor(page: Page) {
    this.dialog = page.getByRole('dialog').filter({
      has: page.getByRole('heading', { name: /Sign in to The Petshop account/i }),
    });
    this.title = this.dialog.getByRole('heading', { name: /Sign in to The Petshop account/i });
    this.continueAsGuestButton = this.dialog.getByRole('button', { name: 'Continue as a Guest' });
  }

  async continueAsGuest(): Promise<void> {
    await expect(this.title).toBeVisible();
    await this.continueAsGuestButton.click();
  }
}
