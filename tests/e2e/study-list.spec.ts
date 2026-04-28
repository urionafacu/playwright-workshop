import { test, expect } from '@playwright/test';
import { isE2EUserConfigured } from './support/e2eEnv';
import { loginThroughStudyList } from './support/auth';

test.describe('SMOKE-02: login to study list @shell @functional', () => {
  test('credentials from env: sign in and show study / worklist', async ({ page }) => {
    test.skip(
      !isE2EUserConfigured(),
      'Set PLAYWRIGHT_BASE_URL, E2E_USER_EMAIL, and E2E_USER_PASSWORD in playwright.env.json.',
    );

    await loginThroughStudyList(page);
    await expect(page).not.toHaveURL(/login/i, { timeout: 5_000 });
  });
});
