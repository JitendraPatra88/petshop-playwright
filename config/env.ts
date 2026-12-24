import * as path from 'path';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

/** Read a whole number from an environment variable, or use the fallback. */
const int = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const isCI = !!process.env.CI;

/**
 * Every environment setting, typed and with a safe default. This is the only file that reads
 * process.env; tests and page objects use `env`. Each setting is documented in .env.example.
 */
export const env = {
  baseUrl: process.env.BASE_URL ?? 'https://www.thepetshop.com',
  isCI,
  workers: int(process.env.WORKERS, 2),
  retries: isCI ? 2 : int(process.env.RETRIES, 1),
  slowMo: int(process.env.SLOW_MO, 0),
  /** Stub the marketing pop-up services listed in test-data/third-party-blocklist.json. */
  blockThirdParty: (process.env.BLOCK_THIRD_PARTY ?? 'true').toLowerCase() !== 'false',
  /** Typed into the checkout contact field only. No order is ever submitted. */
  guestCheckoutEmail: process.env.GUEST_CHECKOUT_EMAIL ?? 'qa.automation.guest@example.com',
  /** The one test account. Blank means the signed-in test of TC-C03 is skipped. */
  account: {
    /** Country code, a space, then the number: "+971 501234567". */
    phone: process.env.PETSHOP_USER_PHONE ?? '',
    password: process.env.PETSHOP_USER_PASSWORD ?? '',
  },
  /** The store works on UAE time, and delivery options depend on it. */
  storeTimezone: 'Asia/Dubai',
} as const;
