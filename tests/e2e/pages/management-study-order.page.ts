import { expect, type Page } from '@playwright/test';
import { getAppsOrigin, getManagementStudyOrderCreatePath } from '../support/e2eEnv';
import { gotoResilient } from '../support/navigation';

/**
 * Asistente "Create order" (órdenes de estudio) — ruta `…/study-order-create/…/patient-section`.
 * Desplegables custom: abrir con `force: true` y elegir la primera `option`.
 */
export class ManagementStudyOrderCreatePage {
  constructor(readonly page: Page) {}

  async gotoPatientSection(): Promise<void> {
    const u = new URL(getManagementStudyOrderCreatePath(), getAppsOrigin()).toString();
    await gotoResilient(this.page, u);
    await expect(this.page).toHaveURL(/study-order-create/i, { timeout: 30_000 });
    await expect(
      this.page
        .getByText(/fill in the information to generate|patient'?s? information|información del paciente/i)
        .first(),
    ).toBeVisible({ timeout: 25_000 });
  }

  async selectFirstComboboxByLabel(label: RegExp): Promise<void> {
    const combobox = this.page.getByRole('combobox', { name: label });
    await combobox.first().click({ force: true, timeout: 20_000 });
    await this.page.getByRole('option').first().click({ timeout: 20_000 });
    await this.page.keyboard.press('Escape').catch(() => undefined);
    await this.page.getByRole('listbox').waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
  }

  /**
   * Tras rellenar el bloque de identificación, el género en EN suele anunciarse como `combobox` "Select an option"
   * (el primero en el formulario, sin otro `name` dedicado aún en muchos despliegues).
   */
  async selectFirstBiologicalGenderIfNeeded(): Promise<void> {
    const gender = this.page.getByRole('combobox', { name: /^Select an option$/i }).first();
    await gender.click({ force: true, timeout: 20_000 });
    await this.page.getByRole('option').first().click({ timeout: 15_000 });
  }

  /** El nombre del paciente a veces se expone como `input` sin el rol "textbox" fiable; placeholder + label son más estables. */
  patientNameField() {
    return this.page
      .getByPlaceholder(/type the patient name|type.*patient|patient name|nombre( del)? paciente/i)
      .or(this.page.getByLabel(/patient name|nombre( del)? paciente/i, { exact: false }))
      .or(this.page.getByRole('textbox', { name: /patient|nombre.*paciente|type the patient/i }))
      .first();
  }

  firstSurnameField() {
    return this.page
      .getByPlaceholder(/patient first surname|apellido paterno|primer apellido|first surname|surname/i)
      .or(this.page.getByLabel(/first surname|apellido paterno|primer apellido/i, { exact: false }))
      .or(this.page.getByRole('textbox', { name: /first surname|apellido|surname|patient first/i }))
      .first();
  }

  birthDateField() {
    return this.page
      .getByPlaceholder(/birth|fecha|naci|dd\/mm|select the birth/i)
      .or(this.page.getByLabel(/birth|fecha( de nacimiento)?/i, { exact: false }))
      .or(this.page.getByRole('textbox', { name: /birth|fecha|naci|select the birth date/i }))
      .first();
  }

  async fillUniquePatientData(runId: string): Promise<void> {
    const name = `E2E Order ${runId}`;
    const nameField = this.patientNameField();
    await nameField.waitFor({ state: 'visible', timeout: 30_000 });
    await nameField.fill(name, { force: true });
    await this.firstSurnameField().fill('Automation', { force: true });
    const birth = this.birthDateField();
    await birth.fill('15/01/1990', { force: true });
    await this.page.keyboard.press('Escape').catch(() => undefined);
  }

  continueButton() {
    return this.page.getByRole('button', { name: /^(Continue|Continuar|Siguiente)\s*$/i });
  }

  generateOrdersButton() {
    return this.page.getByRole('button', { name: /generate orders|generar( órdenes| pedidos)?/i });
  }
}

/** Tras "Continue", intenta que exista al menos un ítem (algunas matrices añaden líneas con botones o diálogos). */
export async function tryAddStudyLineToOrderSheet(page: Page): Promise<void> {
  await expect(page).not.toHaveURL(/\/patient-section(\?|#|$|\/)/, { timeout: 90_000 });
  await page
    .getByRole('button', { name: /add( a| the)? (study|studies|line|test)|agregar estudio|add study|search studies|buscar/i })
    .first()
    .click({ force: true, timeout: 8_000 })
    .catch(() => undefined);
  const dlg = page.getByRole('dialog');
  if (await dlg.isVisible().catch(() => false)) {
    await dlg
      .getByRole('option')
      .first()
      .or(dlg.getByRole('row').first())
      .click({ force: true, timeout: 10_000 })
      .catch(() => undefined);
  }
  await page
    .getByRole('row')
    .filter({ hasText: /\$|CT|US|CR|DO|MR|Angio|C-/i })
    .first()
    .click({ force: true, timeout: 5_000 })
    .catch(() => undefined);
  await page.getByRole('checkbox').first().setChecked(true, { force: true }).catch(() => undefined);
}
