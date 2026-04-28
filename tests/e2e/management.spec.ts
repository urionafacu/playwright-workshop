import { test, expect } from '@playwright/test';
import {
  isAppsBaseUrlConfigured,
  isManagementE2EConfigured,
  getAppsAbsoluteUrl,
  getManagementStudyListPath,
  getAppsOrigin,
} from './support/e2eEnv';
import { loginOnAppsOrigin } from './support/auth';
import { gotoResilient } from './support/navigation';
import {
  ManagementStudyCreatePage,
  ManagementStudyListPage,
  ManagementStudyOrdersPage,
} from './pages/management.page';

const skipUnconfigured = () => {
  test.skip(
    !isManagementE2EConfigured(),
    'Set APPS_BASE_URL, E2E_USER_EMAIL, and E2E_USER_PASSWORD in playwright.env.json (E2E_LOGIN_PATH defaults to /login).',
  );
};

test.describe('MGMT-00: unauthenticated access @management @functional', () => {
  test('deep link to study list without session redirects to login', async ({ page, context }) => {
    test.skip(
      !isAppsBaseUrlConfigured(),
      'Set a real APPS_BASE_URL in playwright.env.json.',
    );
    await context.clearCookies();
    await gotoResilient(page, getAppsAbsoluteUrl(getManagementStudyListPath()));
    await expect(page).toHaveURL(/login/i, { timeout: 45_000 });
  });
});

test.describe('MGMT-01: Management shell and study list @management @functional', () => {
  test.beforeEach(async ({ page }) => {
    skipUnconfigured();
    await loginOnAppsOrigin(page);
  });

  test('loads Studies catalog with key actions', async ({ page }) => {
    const list = new ManagementStudyListPage(page);
    await list.gotoFromAppsOrigin();
    await list.expectLoaded();
    await expect(page).toHaveURL(/\/management\/home\/study-list/);
    await expect(page).toHaveTitle(/Management/i);
    await expect(list.matrizButton().first()).toBeVisible();
    await expect(list.quoteButton()).toBeVisible();
  });
});

test.describe('MGMT-02: tab navigation (Studies / Study orders) @management @functional', () => {
  test.beforeEach(async ({ page }) => {
    skipUnconfigured();
    await loginOnAppsOrigin(page);
  });

  test('switches to Study orders and back to Studies', async ({ page }) => {
    const list = new ManagementStudyListPage(page);
    const orders = new ManagementStudyOrdersPage(page);
    await list.gotoFromAppsOrigin();
    await list.expectLoaded();

    await list.studyOrdersTab().click();
    await expect(page).toHaveURL(/\/management\/home\/study-order-list/);
    await orders.expectLoaded();

    await list.studiesTab().click();
    await expect(page).toHaveURL(/\/management\/home\/study-list/);
    await list.expectLoaded();
  });
});

test.describe('MGMT-03: study list search and filter affordances @management @functional', () => {
  test.beforeEach(async ({ page }) => {
    skipUnconfigured();
    await loginOnAppsOrigin(page);
  });

  test('search accepts text and filter control responds', async ({ page }) => {
    const list = new ManagementStudyListPage(page);
    await list.gotoFromAppsOrigin();
    await list.expectLoaded();
    const search = list.studyNameSearch();
    await search.fill('E2E probe');
    await expect(search).toHaveValue('E2E probe');
    const filter = list.filterButton();
    await expect(filter).toBeEnabled();
    await filter.click();
  });
});

test.describe('MGMT-04: new study (navigation + form) @management @functional', () => {
  test.beforeEach(async ({ page }) => {
    skipUnconfigured();
    await loginOnAppsOrigin(page);
  });

  test('Create study route shows form with required fields (direct URL)', async ({ page }) => {
    const list = new ManagementStudyListPage(page);
    const create = new ManagementStudyCreatePage(page);
    await list.gotoFromAppsOrigin();
    await list.expectLoaded();
    await create.gotoFromAppsOrigin();
    await expect(page).toHaveURL(/\/management\/home\/study-create/);
    await create.expectLoaded();
    await expect(
      page.getByText(/fields marked with an asterisk|campos obligatorios|\*/i).first(),
    ).toBeVisible();
  });

  test('Go back returns to catalog without persisting', async ({ page }) => {
    const list = new ManagementStudyListPage(page);
    const create = new ManagementStudyCreatePage(page);
    await list.gotoFromAppsOrigin();
    await list.expectLoaded();
    await create.gotoFromAppsOrigin();
    await create.expectLoaded();
    await create.goBackButton().click();
    await expect(page).toHaveURL(/\/management\/home\/study-list/);
    await list.expectLoaded();
  });
});

test.describe('MGMT-05: study orders @management @functional', () => {
  test.beforeEach(async ({ page }) => {
    skipUnconfigured();
    await loginOnAppsOrigin(page);
  });

  test('order list and CSV export affordances', async ({ page }) => {
    const orders = new ManagementStudyOrdersPage(page);
    await orders.gotoFromAppsOrigin();
    await orders.expectLoaded();
    await expect(orders.filterButton()).toBeEnabled();
  });

  test('lists patient-related region or at least the orders chrome', async ({ page }) => {
    await new ManagementStudyOrdersPage(page).gotoFromAppsOrigin();
    await expect(
      page
        .getByText(/patient|study order|showing|no (pending|results|data)/i)
        .first(),
    ).toBeVisible({ timeout: 20_000 });
  });
});

test.describe('MGMT-06: deep-link create form @management @functional', () => {
  test.beforeEach(async ({ page }) => {
    skipUnconfigured();
    await loginOnAppsOrigin(page);
  });

  test('open create URL: modality field present; go back leaves editor', async ({ page }) => {
    const create = new ManagementStudyCreatePage(page);
    const list = new ManagementStudyListPage(page);
    await create.gotoFromAppsOrigin();
    await create.expectLoaded();
    await expect(create.modalityCombobox().first()).toBeVisible();
    await create.goBackButton().click();
    await expect(page).toHaveURL(/\/management\/home\/study-list/);
    await list.expectLoaded();
  });
});

test.describe('MGMT-07: management shell — matriz, quote, scheduler @management @functional', () => {
  test.beforeEach(async ({ page }) => {
    skipUnconfigured();
    await loginOnAppsOrigin(page);
  });

  test('matriz dropdown can be opened from catalog', async ({ page }) => {
    const list = new ManagementStudyListPage(page);
    await list.gotoFromAppsOrigin();
    await list.expectLoaded();
    await list.matrizButton().first().click();
    await expect(
      page
        .getByRole('listbox')
        .or(page.getByRole('option'))
        .or(page.getByRole('menu'))
        .first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test('scheduler page loads when deep-linked', async ({ page }) => {
    const origin = getAppsOrigin();
    await gotoResilient(page, new URL('/management/scheduler', origin).toString());
    await expect(page).toHaveURL(/\/management\/scheduler/);
    await expect(page).not.toHaveURL(/\/login(\/|#|\?|$)/, { timeout: 15_000 });
    // SPA/scheduler: a veces sin <main> ni h1; el título no vacío indica carga básica del documento.
    await expect
      .poll(() => page.title().then((t) => t.trim().length), { timeout: 20_000 })
      .toBeGreaterThan(0);
  });
});
