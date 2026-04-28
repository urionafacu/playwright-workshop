import { test, expect } from '@playwright/test';
import { LoginPage } from './pages/login.page';
import { isBaseUrlConfigured, isE2EUserConfigured } from './support/e2eEnv';

test.describe('SMOKE-01: login page and session @shell @functional', () => {
  test('login form shows email, password, and submit', async ({ page }) => {
    test.skip(
      !isBaseUrlConfigured(),
      'Set PLAYWRIGHT_BASE_URL in playwright.env.json (or env) to a real app origin.',
    );
    const login = new LoginPage(page);
    await login.goto();
    await expect(login.emailInput).toBeVisible({ timeout: 20_000 });
    await expect(login.passwordInput).toBeVisible();
    await expect(login.submitButton).toBeVisible();
  });

  test('valid credentials leave the login screen', async ({ page }) => {
    test.skip(
      !isE2EUserConfigured(),
      'Set PLAYWRIGHT_BASE_URL, E2E_USER_EMAIL, and E2E_USER_PASSWORD in playwright.env.json.',
    );
    const email = process.env.E2E_USER_EMAIL!;
    const password = process.env.E2E_USER_PASSWORD!;
    const login = new LoginPage(page);
    await login.goto();
    await login.login(email, password);
    await login.expectSessionEstablished();
  });

  test('invalid password shows an error', async ({ page }) => {
    test.skip(
      !isE2EUserConfigured(),
      'Set PLAYWRIGHT_BASE_URL, E2E_USER_EMAIL, and E2E_USER_PASSWORD in playwright.env.json.',
    );
    const email = process.env.E2E_USER_EMAIL!;
    const login = new LoginPage(page);
    await login.goto();
    await login.login(email, '___InvalidPassword_ForE2E___');
    const errorOrAlert = page
      .getByRole('alert')
      .or(
        page.getByText(
          /invalid|incorrect|failed|error|wrong|no coincid|inválid|credenciales|unauthoriz|forbidden|401|403|inténtalo|try again|revisa|verif/i,
        ),
      )
      .or(page.locator('[class*="error"], [class*="Error"], [data-status="error"]'))
      .first();
    await expect(errorOrAlert).toBeVisible({ timeout: 20_000 });
  });
});
