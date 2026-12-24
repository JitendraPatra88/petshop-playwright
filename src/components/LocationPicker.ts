import { expect, type Locator, type Page } from '@playwright/test';

/** "Set your Delivery Location" dialog (Google Places autocomplete + Confirm). */
export class LocationPicker {
  private readonly dialog: Locator;
  /** Visibility is asserted on the heading because the dialog root is a zero-size wrapper. */
  private readonly title: Locator;
  private readonly searchBox: Locator;
  private readonly confirmButton: Locator;
  private readonly currentlySelected: Locator;

  constructor(page: Page) {
    this.dialog = page.getByRole('dialog').filter({
      has: page.getByRole('heading', { name: 'Set your Delivery Location' }),
    });
    this.title = this.dialog.getByRole('heading', { name: 'Set your Delivery Location' });
    this.searchBox = this.dialog.getByRole('textbox', { name: 'Search for an area, street or building' });
    this.confirmButton = this.dialog.getByRole('button', { name: 'Confirm Location' });
    this.currentlySelected = this.dialog.getByRole('heading', { name: 'Currently selected:' });
  }

  /** Assert the dialog is open and ready for typing. */
  async expectOpen(): Promise<void> {
    await expect(this.title).toBeVisible();
    await expect(this.searchBox).toBeEditable();
  }

  /**
   * Search for an area, pick the suggestion, confirm, and wait for the dialog to close.
   *
   * @param searchTerm what the shopper types, e.g. "Dubai Marina"
   * @param suggestion the exact autocomplete entry to pick
   */
  async chooseLocation(searchTerm: string, suggestion: string): Promise<void> {
    await this.expectOpen();
    await this.searchBox.clear();
    // The autocomplete reacts to key events, which fill() does not send. The 50 ms delay is
    // the typing speed, not a wait.
    await this.searchBox.pressSequentially(searchTerm, { delay: 50 });
    const option = this.dialog.getByRole('button', { name: suggestion, exact: true });
    // BUG-09: the list can stay stuck on results for a partial query ("Dubai" instead of
    // "Dubai Marina"). Re-trigger it with space + backspace, as a user would, until it catches up.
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
