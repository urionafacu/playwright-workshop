import { test, expect } from '@playwright/test';
import { ownedStudies } from './fixtures/owned-studies';

// Tags in describe name enable: pnpm test -- -g "@viewer" / "@visual"
test.describe('SMOKE-00: runner and env @viewer @visual', () => {
  test('loads about:blank and owned-studies placeholder is defined', async ({ page }) => {
    await page.goto('about:blank');
    await expect(page).toHaveURL('about:blank');
    expect(ownedStudies['SMOKE-00']?.studyId).toBeDefined();
  });
});
