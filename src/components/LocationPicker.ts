import { expect, type Locator, type Page } from '@playwright/test';

/** "Set your Delivery Location" dialog (Google Places autocomplete + Confirm). */
export class LocationPicker {
  readonly dialog: Locator;
  /** Visibility is asserted on the heading: the headless-UI dialog root is zero-size. */
  readonly title: Locator;
  readonly searchBox: Locator;
  readonly confirmButton: Locator;
  readonly currentlySelected: Locator;

  constructor(page: Page) {
    this.dialog = page.getByRole('dialog').filter({
      has: page.getByRole('heading', { name: 'Set your Delivery Location' }),
    });
    this.title = this.dialog.getByRole('heading', { name: 'Set your Delivery Location' });
    this.searchBox = this.dialog.getByRole('textbox', { name: 'Search for an area, street or building' });
    this.confirmButton = this.dialog.getByRole('button', { name: 'Confirm Location' });
    this.currentlySelected = this.dialog.getByRole('heading', { name: 'Currently selected:' });
  }

  async expectOpen(): Promise<void> {
    await expect(this.title).toBeVisible();
    await expect(this.searchBox).toBeEditable();
  }

  /**
   * Type like a user (autocomplete reacts to key events, not to fill()),
   * pick the suggestion, confirm, and wait for the dialog to close.
   */
  async chooseLocation(searchTerm: string, suggestion: string): Promise<void> {
    await this.expectOpen();
    await this.searchBox.clear();
    await this.searchBox.pressSequentially(searchTerm, { delay: 50 });
    const option = this.dialog.getByRole('button', { name: suggestion, exact: true });
    // Observed race: the suggestion list can stay stuck on results for a partial
    // query (e.g. "Dubai" instead of "Dubai Marina"). Like a user, re-trigger the
    // autocomplete with a space + backspace until the wanted suggestion appears.
    await expect(async () => {
      if (!(await option.isVisible())) {
        await this.searchBox.press('End');
        await this.searchBox.press('Space');
        await this.searchBox.press('Backspace');
      }
      await expect(option).toBeVisible({ timeout: 4_000 });
    }).toPass({ timeout: 30_000 });
    await option.click();
    await expect(this.currentlySelected).toBeVisible();
    await this.confirmButton.click();
    await expect(this.title).toBeHidden();
  }
}
