import { expect, type Locator, type Page } from '@playwright/test';
import {
  getAppsOrigin,
  getManagementStudyCreatePath,
  getManagementStudyListPath,
  getManagementStudyOrdersPath,
} from '../support/e2eEnv';
import { gotoResilient } from '../support/navigation';

/**
 * Eden Management (catálogo de prestaciones, órdenes, alta de estudios).
 * Cadenas EN/ES: los roles o permisos pueden ocultar "Create study" / "Crear estudio".
 */
export class ManagementStudyListPage {
  constructor(readonly page: Page) {}

  async gotoFromAppsOrigin(): Promise<void> {
    const path = getManagementStudyListPath();
    await gotoResilient(this.page, new URL(path, getAppsOrigin()).toString());
  }

  studiesTab(): Locator {
    return this.page
      .getByRole('link', { name: /Studies|Estudios|Study catalog|Catálogo de estudios/i })
      .first();
  }

  studyOrdersTab(): Locator {
    return this.page.getByRole('link', { name: /study orders|órdenes de estudio|órdenes/i });
  }

  matrizButton(): Locator {
    return this.page.getByRole('button', { name: /^Matriz$/i });
  }

  studyNameSearch(): Locator {
    return this.page
      .getByRole('textbox', { name: /study name|nombre( del| de) estudio|nombre de la búsqueda/i })
      .or(this.page.getByPlaceholder(/study name|nombre|buscar/i));
  }

  filterButton(): Locator {
    return this.page.getByRole('button', { name: /^Filter$|^Filtrar$/i });
  }

  createStudyButton(): Locator {
    return this.page.getByRole('button', {
      name: /create study|crear estudio|nuevo estudio/i,
    });
  }

  quoteButton(): Locator {
    return this.page.getByRole('button', { name: /quote|cotizaci/i });
  }

  firstStudyCard(): Locator {
    return this.page.getByRole('article').first();
  }

  /**
   * Catálogo: pestaña Studies, búsqueda, filtro y cromo (Matriz + Quote).
   * "Crear estudio" no se exige: algunos roles no lo muestran.
   */
  async expectLoaded(): Promise<void> {
    await expect(this.studiesTab()).toBeVisible({ timeout: 30_000 });
    await expect(this.studyNameSearch()).toBeVisible({ timeout: 15_000 });
    await expect(this.filterButton()).toBeVisible();
    await expect(this.matrizButton().first()).toBeVisible();
    await expect(this.quoteButton()).toBeVisible();
  }
}

export class ManagementStudyOrdersPage {
  constructor(readonly page: Page) {}

  async gotoFromAppsOrigin(): Promise<void> {
    const path = getManagementStudyOrdersPath();
    await gotoResilient(this.page, new URL(path, getAppsOrigin()).toString());
  }

  studyOrdersTab(): Locator {
    return this.page.getByRole('link', { name: /study orders|órdenes de estudio|órdenes/i });
  }

  patientOrStudySearch(): Locator {
    return this.page.getByRole('textbox', {
      name: /patient or study name|paciente|nombre( del)? estudio|buscar/i,
    });
  }

  filterButton(): Locator {
    return this.page.getByRole('button', { name: /^Filter$|^Filtrar$/i });
  }

  downloadCsvButton(): Locator {
    return this.page.getByRole('button', { name: /download csv|descargar csv|exportar csv/i });
  }

  async expectLoaded(): Promise<void> {
    await expect(this.studyOrdersTab()).toBeVisible({ timeout: 30_000 });
    await expect(this.patientOrStudySearch()).toBeVisible({ timeout: 15_000 });
    await expect(this.downloadCsvButton()).toBeVisible();
  }
}

export class ManagementStudyCreatePage {
  constructor(readonly page: Page) {}

  async gotoFromAppsOrigin(): Promise<void> {
    const path = getManagementStudyCreatePath();
    await gotoResilient(this.page, new URL(path, getAppsOrigin()).toString());
  }

  goBackButton(): Locator {
    return this.page.getByRole('button', { name: /go back|volver|atrás/i });
  }

  studyNameInput(): Locator {
    return this.page.getByRole('textbox', { name: /type the study name|nombre( del) estudio/i });
  }

  modalityCombobox(): Locator {
    return this.page.getByRole('combobox', { name: /modality|modalidad/i });
  }

  cancelButton(): Locator {
    return this.page.getByRole('button', { name: /^Cancel$|^Cancelar$/i });
  }

  saveButton(): Locator {
    return this.page.getByRole('button', { name: /^Save$|^Guardar$/i });
  }

  async expectLoaded(): Promise<void> {
    await expect(this.goBackButton()).toBeVisible({ timeout: 30_000 });
    await expect(this.studyNameInput()).toBeVisible();
    await expect(this.saveButton()).toBeVisible();
  }
}
