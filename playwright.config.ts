import './tests/e2e/support/env';
import { defineConfig, devices } from '@playwright/test';

const isCi = !!process.env.CI;

const baseURL =
  process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://127.0.0.1:1';

/** Pocos workers contra un solo origen compartido (dev) reducen timeouts y 429. */
const workers = isCi ? 1 : Math.min(2, 8);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  /** Login + viewer Management/PACS suele exceder 30s en red lenta. */
  timeout: 90_000,
  workers,
  reporter: [['html'], ['list']],
  use: {
    baseURL,
    actionTimeout: 30_000,
    navigationTimeout: 60_000,
    trace: 'on-first-retry',
    // Always keep artifacts so you can review runs in test-results/ and the HTML report.
    screenshot: 'on',
    video: 'on',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
