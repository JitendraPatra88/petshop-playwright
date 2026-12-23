import { defineConfig, devices } from '@playwright/test';
import { env } from './config/env';

/**
 * The PetShop user-journey suite.
 *
 * Target is a LIVE production store, so the config deliberately favours
 * politeness and stability over raw speed:
 *  - low worker count, no tight loops
 *  - generous navigation/expect timeouts (real CDN, real third-party scripts)
 *  - trace / screenshot / video kept only when a test fails or is retried
 */
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: env.isCI,
  retries: env.retries,
  workers: env.workers,
  timeout: 120_000,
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
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    launchOptions: { slowMo: env.slowMo },
  },

  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      // Mobile viewport on Chromium engine (Pixel 7): covers the responsive layout
      // (hamburger menu, filter drawer, "Deliver to" header) without another browser download.
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'] },
    },
    {
      // Cross-engine check. Not in the default run to keep live-site traffic low;
      // run with: npm run test:firefox
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } },
    },
  ],
});
