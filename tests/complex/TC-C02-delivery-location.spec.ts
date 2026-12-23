import { test, expect } from '../../src/fixtures/test';
import { isWithinHours, storeClock } from '../../src/utils/store-time';
import { env } from '../../config/env';
import catalog from '../../test-data/catalog.json';
import delivery from '../../test-data/delivery.json';

test.describe('TC-C02 Switch delivery location: 60-minute vs standard', () => {
  test(
    'delivery options on the product page follow the chosen location (data-driven, time-aware)',
    { tag: ['@regression', '@P1', '@complex'] },
    async ({ productPage, locationPicker }) => {
      const { open, close } = delivery.expressServiceHours;
      const clock = storeClock(env.storeTimezone);
      const inServiceHours = isWithinHours(clock.hhmm, open, close);
      test.info().annotations.push({
        type: 'store-time',
        description: `${clock.label}; assumed express window ${open}-${close}; in window: ${inServiceHours}`,
      });

      await test.step('Before choosing a location, 60-minute delivery asks for one', async () => {
        await productPage.gotoFirstAvailable(catalog.productCandidates);
        await expect(productPage.standardDeliveryOption).toBeVisible();
        await expect(productPage.expressDeliveryOption).toContainText(/Select your Location/i);
      });

      // The same session switches location in sequence: the journey under test is the SWITCH.
      for (const location of delivery.locations) {
        await test.step(`Switch delivery location to "${location.search}"`, async () => {
          await productPage.header.openDeliveryLocationPicker();
          await locationPicker.chooseLocation(location.search, location.suggestion);
          // Reload like a shopper continuing to browse: the choice must be persisted, not just painted.
          await productPage.page.reload({ waitUntil: 'load' });
          await expect(productPage.name).toBeVisible();
          await expect(productPage.header.deliveryLocationButton).toContainText(location.headerMustContain);
        });

        await test.step(`"${location.id}": standard delivery always offered`, async () => {
          await expect(productPage.standardDeliveryOption).toBeVisible();
          await expect(productPage.standardDeliveryOption).not.toContainText(/Select your Location/i);
        });

        await test.step(`"${location.id}": 60-minute delivery ${location.expressExpected ? 'offered' : 'NOT offered'}`, async () => {
          if (!location.expressExpected) {
            await expect(productPage.expressDeliveryOption).toHaveCount(0);
            return;
          }
          if (inServiceHours) {
            await expect(productPage.expressDeliveryOption).toBeVisible();
            await expect(productPage.expressDeliveryOption).not.toContainText(/Select your Location/i);
          } else {
            // Out of hours the store may hide or reschedule express: record what was shown, do not fail.
            const shown = (await productPage.expressDeliveryOption.count())
              ? await productPage.expressDeliveryOption.innerText()
              : 'not shown';
            test.info().annotations.push({ type: 'out-of-hours', description: `${location.id} express: ${shown}` });
          }
        });
      }
    },
  );
});
