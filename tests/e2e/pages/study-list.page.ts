import { expect, type Page } from '@playwright/test';
import { getOptionalStudyListPath, getOptionalStudyListTestId } from '../support/e2eEnv';

/**
 * Listado de estudios / worklist PACS. Ajusta `E2E_STUDY_LIST_PATH` o `E2E_STUDY_LIST_TESTID`
 * si el layout de tu entorno no coincide con los criterios por defecto.
 */
export class StudyListPage {
  constructor(readonly page: Page) {}

  /**
   * Si definís `E2E_STUDY_LIST_PATH` en el env, navega a esa ruta bajo `baseURL`
   * (útil cuando el post-login no cae todavía en el listado).
   */
  async gotoIfConfigured(): Promise<void> {
    const p = getOptionalStudyListPath();
    if (p) {
      await this.page.goto(p);
    }
  }

  /**
   * Señal de que el listado está en pantalla: `data-testid` opcional, o tabla / grid, o título de cabecera típico.
   */
  async expectLoaded(): Promise<void> {
    const byTestId = getOptionalStudyListTestId();
    if (byTestId) {
      await expect(this.page.getByTestId(byTestId)).toBeVisible({ timeout: 30_000 });
      return;
    }

    const bySurface = this.page
      .getByRole('table')
      .or(this.page.getByRole('grid'))
      .or(
        this.page.getByRole('heading', {
          name: /stud(y|ies)|estudio|work\s*list|listado|paciente|patient|orden|búsqueda|search|filtro|filter/i,
        }),
      );

    await expect(bySurface.first()).toBeVisible({ timeout: 30_000 });
  }
}
