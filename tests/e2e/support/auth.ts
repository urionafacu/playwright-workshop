import type { Page } from '@playwright/test';
import { LoginPage } from '../pages/login.page';
import { StudyListPage } from '../pages/study-list.page';
import { getAppsAbsoluteUrl, getLoginPath } from './e2eEnv';
import { gotoResilient } from './navigation';

export async function loginAsTestUser(page: Page): Promise<void> {
  const email = process.env.E2E_USER_EMAIL?.trim();
  const password = process.env.E2E_USER_PASSWORD;
  if (!email || !password) {
    throw new Error('E2E_USER_EMAIL and E2E_USER_PASSWORD must be set for loginAsTestUser');
  }
  const login = new LoginPage(page);
  await login.goto();
  await login.login(email, password);
  await login.expectSessionEstablished();
}

/** Login con credenciales de env y comprobación de que el listado de estudios quedó cargado. */
export async function loginThroughStudyList(page: Page): Promise<void> {
  await loginAsTestUser(page);
  const list = new StudyListPage(page);
  await list.gotoIfConfigured();
  await list.expectLoaded();
}

/** Login vía `APPS_BASE_URL` + `E2E_LOGIN_PATH` (misma credencial que PACS/Eden). */
export async function loginOnAppsOrigin(page: Page): Promise<void> {
  const email = process.env.E2E_USER_EMAIL?.trim();
  const password = process.env.E2E_USER_PASSWORD;
  if (!email || !password) {
    throw new Error('E2E_USER_EMAIL and E2E_USER_PASSWORD must be set for loginOnAppsOrigin');
  }
  const login = new LoginPage(page);
  await gotoResilient(page, getAppsAbsoluteUrl(getLoginPath()));
  await login.login(email, password);
  await login.expectSessionEstablished();
}
