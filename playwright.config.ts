import { defineConfig, devices } from '@playwright/test';
import { env } from './config/env';

/**
 * The PetShop user-journey suite.
 *
 * The target is a LIVE production store, so the settings favour politeness and stability over
 * raw speed: few workers, and time limits that suit a real network.
 */
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: env.isCI,
  retries: env.retries,
  workers: env.workers,
  // Limits, not waits: a healthy test never gets near them. The longest journey (TC-C01, five
  // pages and Shopify checkout) needed up to 110 s on a fully loaded laptop.
  timeout: 180_000,
  expect: { timeout: 15_000 },

  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    ['json', { outputFile: 'reports/json/results.json' }],
  ],

  use: {
    baseURL: env.baseUrl,
    locale: 'en-AE',
    timezoneId: env.storeTimezone,
    actionTimeout: 20_000,
    navigationTimeout: 45_000,
    // Evidence is kept only for failed attempts, and linked from the HTML report. Video is off on
    // purpose: on a busy machine the encoder fell behind and blocked the browser from closing,
    // which failed tests whose steps had all passed. A trace has a film strip of every action.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { slowMo: env.slowMo },
  },

  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      // The mobile layout (hamburger menu, filter drawer) on the Chromium engine.
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'] },
    },
    {
      // A second browser engine. Not part of `npm test`, to keep live-site traffic low.
      // Run it with: npm run test:firefox
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } },
    },
  ],
});
