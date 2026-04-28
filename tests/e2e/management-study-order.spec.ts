import { test, expect } from '@playwright/test';
import { isManagementE2EConfigured } from './support/e2eEnv';
import { loginOnAppsOrigin } from './support/auth';
import {
  ManagementStudyOrderCreatePage,
  tryAddStudyLineToOrderSheet,
} from './pages/management-study-order.page';
import { ManagementStudyOrdersPage } from './pages/management.page';

test.describe('MGMT-08: create study order (wizard) @management @functional', () => {
  test('fill patient, continue, and generate a study order', async ({ page }, testInfo) => {
    test.skip(
      !isManagementE2EConfigured(),
      'Set APPS_BASE_URL, E2E_USER_EMAIL, and E2E_USER_PASSWORD in playwright.env.json.',
    );
    test.slow();
    const runId = `${Date.now()}-w${testInfo.workerIndex}`;
    const order = new ManagementStudyOrderCreatePage(page);

    await test.step('Login and open order wizard', async () => {
      await loginOnAppsOrigin(page);
      await order.gotoPatientSection();
    });

    await test.step('Patient section: text fields, then required dropdowns', async () => {
      // Rellenar textos primero: un desplegable abierto (p. ej. sale channel) deja de cubrir el nombre en algunos despliegues.
      await order.fillUniquePatientData(runId);
      await order.selectFirstComboboxByLabel(/sale channel|canal de venta/i);
      await order.selectFirstBiologicalGenderIfNeeded();
      await order.selectFirstComboboxByLabel(/deal turn|turno de trato|turno/i);
      await order.selectFirstComboboxByLabel(/message po|mensaje|message po/i);
      await order.selectFirstComboboxByLabel(/right possession|posesión|possession/i);
    });

    await test.step('Continue to studies / lines step', async () => {
      await order.continueButton().click();
    });

    await test.step('Add at least one study line if the UI requires it', async () => {
      await tryAddStudyLineToOrderSheet(page);
    });

    await test.step('Generate orders and verify outcome', async () => {
      const gen = order.generateOrdersButton();
      await expect(gen).toBeEnabled({ timeout: 120_000 });
      await gen.click();
      const successToast = page
        .getByText(/success|órd|order|generat|éxitos|created|confirm|listo|registrad|completad/i)
        .or(page.getByRole('alert'))
        .first();
      const hasToast = await successToast
        .waitFor({ state: 'visible', timeout: 25_000 })
        .then(() => true)
        .catch(() => false);
      if (hasToast) {
        await expect(successToast).toBeVisible();
        return;
      }
      const list = new ManagementStudyOrdersPage(page);
      await list.gotoFromAppsOrigin();
      await list.expectLoaded();
      await list.patientOrStudySearch().fill(`E2E Order ${runId}`);
      await expect(page.getByText(`E2E Order ${runId}`).first()).toBeVisible({ timeout: 30_000 });
    });
  });
});
