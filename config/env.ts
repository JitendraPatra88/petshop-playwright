import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

const int = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Single source of truth for environment settings.
 * Tests and page objects never read process.env directly.
 */
export const env = {
  baseUrl: process.env.BASE_URL ?? 'https://www.thepetshop.com',
  isCI: !!process.env.CI,
  workers: int(process.env.WORKERS, 2),
  retries: process.env.CI ? 2 : int(process.env.RETRIES, 1),
  slowMo: int(process.env.SLOW_MO, 0),
  /** Stub marketing pop-up services listed in test-data/third-party-blocklist.json. */
  blockThirdParty: (process.env.BLOCK_THIRD_PARTY ?? 'true').toLowerCase() !== 'false',
  guestCheckoutEmail: process.env.GUEST_CHECKOUT_EMAIL ?? 'qa.automation.guest@example.com',
  account: {
    email: process.env.PETSHOP_USER_EMAIL ?? '',
    password: process.env.PETSHOP_USER_PASSWORD ?? '',
  },
  /** The store operates on UAE time; delivery options depend on it. */
  storeTimezone: 'Asia/Dubai',
} as const;
