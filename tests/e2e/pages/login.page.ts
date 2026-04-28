import { expect, type Locator, type Page } from '@playwright/test';
import { getLoginPath } from '../support/e2eEnv';
import { defaultGotoOptions } from '../support/navigation';

/**
 * Login screen — locators are resilient to EN/ES copy. Tighten selectors once your app’s UI is fixed.
 */
export class LoginPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page
      .getByRole('textbox', { name: /email|e-mail|correo/i })
      .or(page.getByPlaceholder(/email|e-mail|correo/i));
    this.passwordInput = page
      .getByLabel(/password|contraseña|clave/i)
      .or(page.locator('input[type="password"]').first());
    this.submitButton = page.getByRole('button', {
      // "Login" (one word) is common; "log in" is two words — both need to be covered.
      name: /sign in|log in|login|iniciar sesión|iniciar|ingresar|entrar|continue|continuar|submit/i,
    });
  }

  async goto(): Promise<void> {
    await this.page.goto(getLoginPath(), defaultGotoOptions);
  }

  async login(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  /**
   * Sesión: salir de la ruta `/login` (el input puede seguir en el árbol en SPAs; la URL manda).
   */
  async expectSessionEstablished(): Promise<void> {
    await this.page.waitForFunction(
      () => {
        const path = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
        return !path.endsWith('/login') && path !== 'login';
      },
      { timeout: 60_000 },
    );
  }
}
