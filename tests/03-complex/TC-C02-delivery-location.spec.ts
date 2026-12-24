import { test, expect } from '../../src/fixtures/test';
import { env } from '../../config/env';
import { ProductPage } from '../../src/pages/ProductPage';
import { isWithinHours, storeTime } from '../../src/utils/store-time';
import catalog from '../../test-data/catalog.json';
import delivery from '../../test-data/delivery.json';

/**
 * TC-C02 | Switch delivery location: 60-minute vs standard delivery
 * Level: Complex | Priority: P1 | Pack: regression
 *
 * Objective
 *   Prove the delivery promise follows the shopper's location. 60-minute delivery is the
 *   store's main selling point, and promising it where it is not available breaks trust.
 *
 * Preconditions
 *   No delivery location set (new browser session). At least one candidate product in stock.
 *
 * Test data
 *   delivery.json > locations            each area, and whether 60-minute delivery is expected
 *   delivery.json > expressServiceHours  assumed 60-minute service window, in UAE time
 *
 * Steps
 *   1. Open an in-stock product without a delivery location.
 *   Then, for each location, in the same session:
 *   2. Choose the location in "Deliver to", and reload the page.
 *   3. Check standard delivery.
 *   4. Check 60-minute delivery.
 *
 * Expected result
 *   1. Standard delivery is offered. 60-minute delivery asks for a location.
 *   2. The header shows the chosen area after the reload, so the choice was saved.
 *   3. Standard delivery is offered and no longer asks for a location.
 *   4. Dubai Marina: 60-minute delivery is offered. Fujairah: it is not.
 *      Outside service hours the store may hide it even in Dubai, so what was shown is recorded
 *      in the report instead of asserted.
 */
test.describe('TC-C02 Switch delivery location: 60-minute vs standard', () => {
  test(
    'delivery options on the product page follow the chosen location',
    { tag: ['@regression', '@P1', '@complex'] },
    async ({ productPage, locationPicker }) => {
      const { open, close } = delivery.expressServiceHours;
      const now = storeTime(env.storeTimezone);
      const inServiceHours = isWithinHours(now, open, close);
      test.info().annotations.push({
        type: 'store-time',
        description: `${now} ${env.storeTimezone}; 60-minute window ${open}-${close}; inside it: ${inServiceHours}`,
      });

      await test.step('1. Without a location, 60-minute delivery asks for one', async () => {
        await productPage.gotoFirstAvailable(catalog.productCandidates);
        await expect(productPage.standardDeliveryOption).toBeVisible();
        await expect(productPage.expressDeliveryOption).toContainText(ProductPage.LOCATION_PROMPT);
      });

      // One session on purpose: the journey under test is the SWITCH from one area to the next.
      for (const location of delivery.locations) {
        await test.step(`2. Switch to "${location.search}": the choice survives a reload`, async () => {
          await productPage.header.openDeliveryLocationPicker();
          await locationPicker.chooseLocation(location.search, location.suggestion);
          await productPage.reload();
          await expect(productPage.header.deliveryLocationButton).toContainText(location.headerMustContain);
        });

        await test.step(`3. "${location.search}": standard delivery is offered`, async () => {
          await expect(productPage.standardDeliveryOption).toBeVisible();
          await expect(productPage.standardDeliveryOption).not.toContainText(ProductPage.LOCATION_PROMPT);
        });

        const promise = location.expressExpected ? 'offered' : 'NOT offered';
        await test.step(`4. "${location.search}": 60-minute delivery is ${promise}`, async () => {
          const express = productPage.expressDeliveryOption;
          if (!location.expressExpected) {
            await expect(express).toHaveCount(0);
          } else if (inServiceHours) {
            await expect(express).toBeVisible();
            await expect(express).not.toContainText(ProductPage.LOCATION_PROMPT);
          } else {
            const shown = (await express.count()) > 0 ? await express.innerText() : 'not shown';
            test.info().annotations.push({
              type: 'out-of-hours',
              description: `60-minute delivery in ${location.search}: ${shown}`,
            });
          }
        });
      }
    },
  );
});
